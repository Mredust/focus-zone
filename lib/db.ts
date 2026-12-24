import { Pool } from 'pg'
import type { Todo, FocusRecord, ActiveTimer } from './types'
import type { BackupData } from './backup'

// 所有表均以 fz_ 前缀命名，避免与同一数据库中的其它项目冲突
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS fz_todos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  created_at BIGINT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS fz_focus_records (
  id TEXT PRIMARY KEY,
  todo_id TEXT NOT NULL,
  title TEXT NOT NULL,
  start_at BIGINT NOT NULL,
  end_at BIGINT NOT NULL,
  duration_sec INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS fz_active_timer (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  todo_id TEXT NOT NULL,
  title TEXT NOT NULL,
  start_at BIGINT NOT NULL,
  accumulated_sec INTEGER NOT NULL,
  running BOOLEAN NOT NULL
);
`

type GlobalDb = {
  __fzPool?: Pool
  __fzSchemaReady?: Promise<void>
}

const globalForDb = globalThis as unknown as GlobalDb

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not configured')
  if (!globalForDb.__fzPool) {
    const pool = new Pool({
      connectionString,
      ssl: connectionString.includes('sslmode=disable') ? undefined : { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    })
    // 空闲连接被网络中断时只记录日志，避免未捕获的 error 事件导致进程崩溃
    pool.on('error', (error) => {
      console.error('[db] 空闲数据库连接异常', error)
    })
    globalForDb.__fzPool = pool
  }
  return globalForDb.__fzPool
}

export async function ensureSchema(pool: Pool = getPool()): Promise<void> {
  if (!globalForDb.__fzSchemaReady) {
    globalForDb.__fzSchemaReady = pool.query(SCHEMA_SQL).then(
      () => undefined,
      (error) => {
        globalForDb.__fzSchemaReady = undefined
        throw error
      },
    )
  }
  return globalForDb.__fzSchemaReady
}

export async function readCloudState(): Promise<BackupData> {
  const pool = getPool()
  await ensureSchema(pool)
  const [todosRes, recordsRes, timerRes] = await Promise.all([
    pool.query('SELECT id, title, created_at, completed FROM fz_todos ORDER BY created_at DESC'),
    pool.query(
      'SELECT id, todo_id, title, start_at, end_at, duration_sec FROM fz_focus_records ORDER BY end_at ASC',
    ),
    pool.query('SELECT todo_id, title, start_at, accumulated_sec, running FROM fz_active_timer WHERE id = 1'),
  ])
  const todos: Todo[] = todosRes.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    createdAt: Number(row.created_at),
    completed: Boolean(row.completed),
  }))
  const focusRecords: FocusRecord[] = recordsRes.rows.map((row) => ({
    id: String(row.id),
    todoId: String(row.todo_id),
    title: String(row.title),
    startAt: Number(row.start_at),
    endAt: Number(row.end_at),
    durationSec: Number(row.duration_sec),
  }))
  const timerRow = timerRes.rows[0]
  const activeTimer: ActiveTimer | null = timerRow
    ? {
        todoId: String(timerRow.todo_id),
        title: String(timerRow.title),
        startAt: Number(timerRow.start_at),
        accumulatedSec: Number(timerRow.accumulated_sec),
        running: Boolean(timerRow.running),
      }
    : null
  return { todos, focusRecords, activeTimer }
}

export async function writeCloudState(data: BackupData): Promise<void> {
  const pool = getPool()
  await ensureSchema(pool)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM fz_todos')
    for (const todo of data.todos) {
      await client.query(
        'INSERT INTO fz_todos (id, title, created_at, completed) VALUES ($1, $2, $3, $4)',
        [todo.id, todo.title, todo.createdAt, todo.completed],
      )
    }
    await client.query('DELETE FROM fz_focus_records')
    for (const record of data.focusRecords) {
      await client.query(
        'INSERT INTO fz_focus_records (id, todo_id, title, start_at, end_at, duration_sec) VALUES ($1, $2, $3, $4, $5, $6)',
        [record.id, record.todoId, record.title, record.startAt, record.endAt, record.durationSec],
      )
    }
    if (data.activeTimer) {
      const timer = data.activeTimer
      await client.query(
        `INSERT INTO fz_active_timer (id, todo_id, title, start_at, accumulated_sec, running)
         VALUES (1, $1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           todo_id = EXCLUDED.todo_id,
           title = EXCLUDED.title,
           start_at = EXCLUDED.start_at,
           accumulated_sec = EXCLUDED.accumulated_sec,
           running = EXCLUDED.running`,
        [timer.todoId, timer.title, timer.startAt, timer.accumulatedSec, timer.running],
      )
    } else {
      await client.query('DELETE FROM fz_active_timer')
    }
    await client.query('COMMIT')
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch {
      // 忽略回滚失败，向上抛出原始错误
    }
    throw error
  } finally {
    client.release()
  }
}
