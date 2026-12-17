const { spawn, spawnSync } = require('node:child_process')
const { randomBytes } = require('node:crypto')
const { existsSync, readFileSync } = require('node:fs')
const net = require('node:net')
const path = require('node:path')
const { createInterface } = require('node:readline')
const { setTimeout: wait } = require('node:timers/promises')

const root = __dirname
const backend = path.join(root, 'backend')
const frontend = path.join(root, 'frontend')
const machineLearning = path.join(root, 'machine-learning')
const frontendPort = 5173
const aiServiceDefaultPort = 8000
const frontendUrl = `http://127.0.0.1:${frontendPort}`
const children = []
let stopping = false
let terminal

function stop(code = 0) {
  if (stopping) return
  stopping = true
  process.exitCode = code
  terminal?.close()
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill()
  }
}

function startProcess(label, executable, args, cwd, env) {
  const child = spawn(executable, args, {
    cwd,
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
    windowsHide: true,
  })
  children.push(child)
  child.once('error', (error) => {
    console.error(`${label}: ${error.message}`)
    stop(1)
  })
  child.once('exit', (code, signal) => {
    if (stopping) return
    console.error(`${label} đã dừng (${signal || code}). Xem thông báo ở trên.`)
    stop(1)
  })
}

function startNode(label, entry, args, cwd, env) {
  startProcess(label, process.execPath, [entry, ...args], cwd, env)
}

async function checkReady(url, description, check) {
  const deadline = Date.now() + 30_000
  while (!stopping && Date.now() < deadline) {
    let response
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(1500) })
    } catch {
      await wait(250)
      continue
    }
    if (response.ok && await check(response)) return
    throw new Error(`${description} trả HTTP ${response.status} hoặc dữ liệu không hợp lệ.`)
  }
  if (!stopping) throw new Error(`Hết thời gian chờ ${description}.`)
}

function ensurePortAvailable(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer()
    probe.once('error', (error) => {
      reject(new Error(`Không thể dùng cổng ${port} (${error.code}). Hãy dừng tiến trình cũ đang dùng cổng này.`))
    })
    probe.listen(port, () => probe.close(resolve))
  })
}

async function main() {
  const dotenvPath = path.join(backend, 'node_modules', 'dotenv')
  const viteEntry = path.join(frontend, 'node_modules', 'vite', 'bin', 'vite.js')
  if (!existsSync(path.join(backend, 'node_modules', 'mssql')) || !existsSync(dotenvPath) || !existsSync(viteEntry)) {
    throw new Error('Thiếu thư viện Node.js. Chạy npm.cmd ci --prefix backend và npm.cmd ci --prefix frontend.')
  }

  const envFile = path.join(backend, '.env')
  if (!existsSync(envFile)) {
    throw new Error('Thiếu backend/.env. Sao chép backend/.env.example rồi điền cấu hình SQL Server.')
  }

  const backendEnv = { ...require(dotenvPath).parse(readFileSync(envFile)), ...process.env }
  const backendPort = Number(backendEnv.PORT || 5000)
  const aiServicePort = Number(backendEnv.AI_SERVICE_PORT || aiServiceDefaultPort)
  if (!Number.isInteger(backendPort) || backendPort < 1 || backendPort > 65535 || backendPort === frontendPort) {
    throw new Error(`PORT trong cấu hình backend phải là cổng TCP hợp lệ và khác ${frontendPort}.`)
  }
  if (
    !Number.isInteger(aiServicePort) ||
    aiServicePort < 1 ||
    aiServicePort > 65535 ||
    aiServicePort === backendPort ||
    aiServicePort === frontendPort
  ) {
    throw new Error('AI_SERVICE_PORT phải là cổng TCP hợp lệ và không trùng các dịch vụ khác.')
  }
  const backendUrl = `http://127.0.0.1:${backendPort}`
  const aiServiceUrl = `http://127.0.0.1:${aiServicePort}`

  const localPython = path.join(root, '.venv', 'ml-runtime',
    process.platform === 'win32' ? 'Scripts' : 'bin',
    process.platform === 'win32' ? 'python.exe' : 'python')
  const python = backendEnv.ML_PYTHON_PATH || backendEnv.PYTHON || (existsSync(localPython) ? localPython : 'python')
  const pythonCheck = spawnSync(python, ['-c', 'import fastapi, joblib, sklearn, uvicorn'], {
    cwd: backend,
    stdio: 'ignore',
    timeout: 15_000,
    windowsHide: true,
  })
  if (pythonCheck.status !== 0) {
    throw new Error('Python AI thiếu FastAPI, Uvicorn, joblib hoặc scikit-learn. Cài machine-learning/requirements.txt.')
  }

  const aiServiceApiKey = backendEnv.AI_SERVICE_API_KEY || randomBytes(32).toString('hex')
  await ensurePortAvailable(backendPort)
  await ensurePortAvailable(aiServicePort)
  await ensurePortAvailable(frontendPort)
  if (stopping) return

  console.log('Đang khởi động dịch vụ AI…')
  startProcess(
    'AI service',
    python,
    ['-m', 'uvicorn', 'ai_service:app', '--host', '127.0.0.1', '--port', String(aiServicePort)],
    machineLearning,
    {
      ...process.env,
      AI_SERVICE_API_KEY: aiServiceApiKey,
      PURCHASE_INTENT_MODEL_PATH: backendEnv.PURCHASE_INTENT_MODEL_PATH || '',
    },
  )
  await checkReady(`${aiServiceUrl}/health`, 'AI service', async (response) =>
    (await response.json()).status === 'ok')
  if (stopping) return

  console.log('Đang khởi động backend và kết nối SQL Server…')
  startNode('Backend', path.join(backend, 'server.js'), [], backend, {
    ...backendEnv,
    PORT: String(backendPort),
    ML_PYTHON_PATH: python,
    AI_SERVICE_URL: aiServiceUrl,
    AI_SERVICE_API_KEY: aiServiceApiKey,
  })
  try {
    await checkReady(`${backendUrl}/api/products?limit=1`, 'API sản phẩm',
      async (response) => (await response.json()).success === true)
  } catch (error) {
    throw new Error(`${error.message} Kiểm tra backend/.env và backend/database/schema.sql.`)
  }
  if (stopping) return

  const viteArgs = ['--host', '127.0.0.1', '--port', String(frontendPort), '--strictPort']
  if (process.argv.includes('--open')) viteArgs.push('--open')
  startNode('Frontend', viteEntry, viteArgs, frontend, {
    ...process.env, VITE_API_BASE_URL: backendUrl,
  })
  await checkReady(frontendUrl, 'Frontend', async (response) => (await response.text()).includes('id="root"'))
  if (stopping) return

  console.log(`\nCửa hàng: ${frontendUrl}\nAPI: ${backendUrl}\nAI: ${aiServiceUrl}\nNhấn Enter hoặc Ctrl+C để dừng các dịch vụ.\n`)
  if (process.stdin.isTTY) {
    terminal = createInterface({ input: process.stdin })
    terminal.once('line', () => stop())
    terminal.once('SIGINT', () => stop())
  }
}

process.on('SIGINT', () => stop())
process.on('SIGTERM', () => stop())
main().catch((error) => {
  console.error(error.message)
  stop(1)
})
