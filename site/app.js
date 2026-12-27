// Content and the 2D interactive diagrams. The three.js scenes are in scenes.js.
const REPO = 'https://github.com/CyberdyneCorp/prometheus-agent';
const SPEC = REPO + '/blob/main/openspec/changes/bootstrap-prometheus-agent/specs/';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const guide = (f, t) => `<a href="${REPO}/blob/main/docs/guide/${f}.md">${t}</a>`;
const spec = f => `<a href="${SPEC}${f}/spec.md">${f}</a>`;
const crateLink = c => `<a href="${REPO}/tree/main/crates/${crateDir(c)}">${crateDir(c)}</a>`;
const crateDir = c => c === 'prometheus' ? c : 'pmt-' + c;
const code = s => `<div class="code"><button type="button" data-copy>Copy</button><pre><code>${esc(s).replace(/(^|\n)(&#35;[^\n]*|# [^\n]*)/g, '$1<span class="c">$2</span>')}</code></pre></div>`;

// A row of buttons where one is pressed. Calls show(index) on every choice.
function choices(id, labels, show) {
  const box = $(id);
  box.innerHTML = labels.map((l, i) => `<button type="button" id="${id}-${i}" aria-pressed="false">${l}</button>`).join('');
  const pick = i => {
    [...box.children].forEach((b, j) => b.setAttribute('aria-pressed', i === j));
    show(i);
  };
  box.addEventListener('click', e => { const i = [...box.children].indexOf(e.target); if (i >= 0) pick(i); });
  pick(0);
}

document.addEventListener('click', async e => {
  if (!e.target.matches('[data-copy]')) return;
  const text = e.target.nextElementSibling.textContent;
  try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; }
  catch { getSelection().selectAllChildren(e.target.nextElementSibling); e.target.textContent = 'Selected'; }
  setTimeout(() => { e.target.textContent = 'Copy'; }, 1500);
});

// ---- Get started ----------------------------------------------------------
{
  const steps = [
    ['Get the code', `git clone ${REPO}.git\ncd prometheus-agent`],
    ['Build and install <code>prometheus</code> and its short name <code>pmt</code>', 'scripts/dev-install     # an optimized build, into ~/.cargo/bin'],
    ['Watch it fix a bug, offline', 'prometheus demo'],
    ['Connect a model and start chatting', 'prometheus setup\nprometheus'],
  ];
  $('steps').innerHTML = steps.map(([t, c]) => `<li><h3>${t}</h3>${code(c)}</li>`).join('')
    + '<li>The demo uses a scripted stand-in for the model and its own temporary home, and should end with <code>Total: 85.15</code>. Setup takes an API key, a subscription sign-in or a local model.</li>';

  const goals = [
    ['Code with it', 'Start in a separate git worktree so your checkout stays untouched, or let your editor drive it through ACP.',
      'prometheus chat -w fix-login\n\n# keep working until a judge says the goal is met\n/goal port the parser to the new AST\n\n# check that editors can launch it\nprometheus acp --check', [['worktrees', 'Git worktrees'], ['session-automation', 'Session automation'], ['acp', 'Editors over ACP']]],
    ['Run a chat bot', 'Nobody can talk to the bot by default. A stranger gets an 8-character code, and you approve it.',
      'prometheus secrets set TELEGRAM_BOT_TOKEN\nprometheus config set gateway.platforms.telegram.enabled true\nprometheus config set gateway.platforms.telegram.token_secret TELEGRAM_BOT_TOKEN\nprometheus daemon start\nprometheus gateway status\nprometheus pairing approve telegram <code>', [['gateway', 'The messaging gateway'], ['bot-mode', 'Bot Mode']]],
    ['Schedule work', 'The daemon fires each occurrence at most once and records every run.',
      'prometheus cron add "weekdays at 9am" \\\n  --prompt "Summarise yesterday\'s merged pull requests" \\\n  --deliver telegram\nprometheus cron list', [['cron', 'Scheduled jobs'], ['kanban', 'Kanban']]],
    ['Call it from code', 'An OpenAI-compatible server on your machine. It stays off until you enable it and store a key.',
      'openssl rand -hex 32 | prometheus secrets set API_SERVER_KEY\nprometheus config set api_server.enabled true\nprometheus daemon restart\n\n# then point any OpenAI client at\n# http://127.0.0.1:8642/v1', [['api-server', 'The API server'], ['sdks', 'Client SDKs']]],
    ['Move from Hermes', 'The source is only read, never changed. Look at the plan before you import.',
      'prometheus migrate from-hermes --dry-run\nprometheus migrate from-hermes', [['migration', 'Migrating'], ['python-bridge', 'The python bridge']]],
  ];
  choices('goals', goals.map(g => g[0]), i => {
    const [, t, c, links] = goals[i];
    $('goal').innerHTML = `<p>${t}</p>${code(c)}<p style="margin-top:12px">Read more: ${links.map(l => guide(...l)).join(', ')}.</p>`;
  });

  const shots = [
    ['tui-demo', 'The terminal UI after the agent fixed the ledger bug.'], ['dashboard-chat', 'The same task in the web dashboard, with its tool calls.'],
    ['desktop-chat', 'The desktop app, attached to the local daemon.'], ['dashboard-kanban', 'A kanban board whose tasks are worked by agent profiles.'],
    ['dashboard-evolution', 'An evolution run and the candidate it picked.'], ['desktop-bots', 'Bot Mode: each profile is a bot with a name and a face.'],
  ];
  $('shots').innerHTML = shots.map(([f, t]) => `<figure><img src="images/${f}.png" alt="${t}" loading="lazy"><figcaption>${t}</figcaption></figure>`).join('');
  const move = d => $('shots').scrollBy({ left: d * $('shots').firstElementChild.offsetWidth, behavior: 'smooth' });
  $('prev').onclick = () => move(-1);
  $('next').onclick = () => move(1);
}

// ---- Ideas ----------------------------------------------------------------
{
  // title, pitch, commands or configuration, what it needs, guides
  const ideas = {
    'For your code': [
      ['Review every pull request', 'GitHub calls a webhook and the agent reads the change.',
        '# config.toml of your profile\n[gateway.platforms.webhook]\nenabled = true\n\n[gateway.platforms.webhook.routes.pr]\nsecret_secret = "GITHUB_WEBHOOK_SECRET"\nevents = ["pull_request"]\nprompt = "Review PR #{pull_request.number}: {pull_request.html_url}"\ncoalesce = { key = "pull_request.number", window_secs = 60 }',
        'Needs an address GitHub can reach. Webhook runs get read-only web tools unless the route names more <code>toolsets</code>, which a private repository will need.', [['gateway', 'The messaging gateway']]],
      ['Hand over an issue and let it work', 'It keeps going on its own branch until a judge agrees it is done.',
        'prometheus chat -w issue-123\n\n# then, in the chat\n/goal fix issue #123 and make its tests pass',
        'Your own checkout stays as it was.', [['worktrees', 'Git worktrees'], ['session-automation', 'Session automation']]],
      ['Keep an eye on a deploy', 'Ask once, and it checks every few minutes.',
        '# in a chat\n/loop 5m check the deploy and tell me if anything failed',
        'Tell it where to look, such as a status page or a command it may run.', [['session-automation', 'Session automation']]],
    ],
    'For your team': [
      ['Send a morning briefing', 'Yesterday’s merged work, in the chat before stand-up.',
        'prometheus cron add "weekdays at 9am" \\\n  --prompt "Summarise yesterday\'s merged pull requests" \\\n  --deliver telegram',
        'Needs a connected chat and access to your repository.', [['cron', 'Scheduled jobs']]],
      ['Pass on only the alerts that matter', 'Critical alerts reach the chat and the rest are dropped. No model runs, so it costs no tokens.',
        '# config.toml, with the webhook adapter enabled\n[gateway.platforms.webhook.routes.alerts]\nsecret_secret = "ALERTS_SECRET"\ndeliver_only = true\ndeliver = "telegram"\nprompt = "ALERT {alert.name} on {alert.host}"\nfilters = { equals = { path = "payload.alert.severity", value = "critical" } }',
        'Match the field names to what your monitoring tool sends.', [['gateway', 'The messaging gateway']]],
      ['Run a small team of agents', 'Give each profile a role and let them work through a shared board.',
        'prometheus profile create analyst --clone-from default\nprometheus profile create writer --clone-from default\nprometheus kanban create "Collect this month\'s changes" --assignee analyst\n# use the id it prints as the parent\nprometheus kanban create "Draft the release notes" \\\n  --assignee writer --parent <id> --review',
        'The writer waits for the analyst, and the draft waits for your approval.', [['kanban', 'Kanban'], ['configuration-and-profiles', 'Profiles']]],
    ],
    'For yourself': [
      ['Keep a private assistant offline', 'Run an open model on your own machine at no cost per message.',
        'prometheus local install\nprometheus local catalog      # shows what fits your hardware\nprometheus local pull <model>\nprometheus local use <model>',
        'After the download, prompts to the model stay on your machine. Web tools still use the network if it calls them.', [['local-models', 'Local models']]],
      ['Talk instead of typing', 'Ask out loud and hear the answer.',
        '# in a chat\n/voice on\n/voice tts',
        'Needs a microphone and a speech-to-text provider.', [['voice', 'Voice mode']]],
      ['Let it use a desktop app', 'For the program that has no API: it sees the window, clicks and types.',
        'prometheus computer-use install\nprometheus computer-use doctor\nprometheus computer-use permissions status',
        'Works in the background without moving your cursor. Start with something you can undo.', [['computer-use', 'Computer use']]],
    ],
    'To explore': [
      ['Research a question from several sides', 'Subagents each take a part, then the main agent compares what they found.',
        '# in a chat\nUse three subagents to compare SQLite, DuckDB and PostgreSQL\nfor a desktop app. Cite your sources and save a table to notes.md',
        'Needs web search set up. Each subagent has its own budget.', [['delegation', 'Subagents'], ['files-and-web', 'File and web tools']]],
      ['Measure a model before you switch', 'Run the same tasks and compare the results, not impressions.',
        '# the built-in suite, offline with the mock model\nprometheus eval run smoke --provider mock --run-id first\nprometheus eval judge first\nprometheus eval report first',
        'Then repeat with a real provider and tasks of your own.', [['eval', 'Evaluation suites']]],
      ['Teach it a job it keeps getting wrong', 'It tries better instructions on a real task and shows you the winner.',
        'prometheus config set evolve.enabled true\nprometheus evolve run --task weekly-report.toml --budget-usd 2\nprometheus evolve proposals',
        'You write the task file, set the spending limit and approve the change.', [['harness', 'The harness and its evolution']]],
    ],
  };
  $('idea').innerHTML = Object.entries(ideas).map(([group, list]) => `<div><h3>${group}</h3>${list.map(([t, pitch, c, needs, links], i) =>
    `<details${i ? '' : ' open'}><summary>${t}<span>${pitch}</span></summary>${code(c)}<p style="margin-top:12px">${needs} ${links.map(l => guide(...l)).join(', ')}.</p></details>`).join('')}</div>`).join('');
}

// ---- Architecture ---------------------------------------------------------
{
  // id: [x, y, w, h, title, subtitle, description, crates, guide]
  const nodes = {
    tui: [10, 14, 140, 54, 'Terminal', 'CLI and TUI', 'The line interface and the full-screen terminal UI.', ['tui'], 'tui'],
    desk: [170, 14, 140, 54, 'Desktop app', 'Tauri shell', 'A thin native shell. Closing it never stops a turn.', ['desktop'], 'desktop'],
    web: [330, 14, 140, 54, 'Dashboard', 'in the browser', 'Served by the daemon itself, on loopback port 9120 by default.', ['web'], 'dashboard'],
    acp: [490, 14, 140, 54, 'Editors', 'over ACP', 'Zed, VS Code, JetBrains and other ACP clients view a daemon session.', ['acp'], 'acp'],
    api: [650, 14, 140, 54, 'Your programs', 'OpenAI API', 'OpenAI-compatible HTTP on port 8642, off by default.', ['api', 'sdk'], 'api-server'],
    chat: [810, 14, 140, 54, 'Chat apps', '8 built in', 'Telegram, Discord, Slack, Email, Matrix, Signal, WhatsApp and webhooks. More platforms come as plugins.', ['adapters-telegram', 'adapters-slack', 'adapters-matrix'], 'gateway'],
    listen: [10, 140, 780, 54, 'Client listeners', 'JSON-RPC over loopback WebSocket, plus HTTP for the API', 'Each local connection needs a one-use ticket. The protocol schema is generated from Rust types.', ['rpc', 'gateway'], 'client-protocol'],
    gate: [810, 140, 140, 54, 'Gateway', 'chats to sessions', 'Checks who may talk, maps each chat to a session and sends replies through a durable outbox.', ['gateway'], 'gateway'],
    learn: [10, 240, 190, 64, 'Memory and skills', 'and past lessons', 'Durable facts, reusable procedures and the experience library.', ['memory', 'skills', 'evolve'], 'memory'],
    agent: [290, 240, 440, 64, 'Agent turn loop', 'budgets, compression, delegation, crash journal', 'The one loop every surface runs. The system prompt is frozen per session so the provider’s cache keeps working.', ['agent', 'delegation'], 'turns'],
    cron: [790, 236, 160, 54, 'Cron and kanban', 'work without you', 'Fires scheduled jobs and hands ready board tasks to worker profiles.', ['cron', 'kanban'], 'cron'],
    db: [10, 350, 190, 60, 'state.db', 'SQLite per profile', 'Sessions, full-text search, memory, jobs and the turn journal. Large files go to a content-addressed store.', ['store'], 'sessions'],
    tools: [290, 350, 440, 60, 'Tool registry', 'grants, approvals, scheduling by resource', 'Each tool declares its effect and the capabilities it needs. The registry decides what a session sees and may call.', ['tools'], 'tools'],
    obs: [790, 350, 160, 60, 'Trajectories', 'and cost ledger', 'One event format for every surface, OpenTelemetry export, and a token and cost record per call.', ['obs'], 'observability'],
    sbx: [10, 492, 170, 58, 'OS sandbox', 'commands run here', 'Local commands run confined; their network goes through an egress proxy. Containers, SSH and remote backends are options.', ['sandbox'], 'sandbox'],
    wasm: [200, 492, 170, 58, 'WASM plugins', 'granted powers only', 'Components run by Wasmtime with capped time and memory.', ['plugins'], 'plugins'],
    mcp: [390, 492, 170, 58, 'MCP servers', 'local or HTTP', 'External tool servers. Prometheus can also act as one.', ['mcp'], 'mcp'],
    py: [580, 492, 170, 58, 'Python bridge', 'Hermes plugins', 'A managed CPython process, separate from the agent.', ['pybridge'], 'python-bridge'],
    llm: [790, 492, 160, 58, 'Models', 'cloud or local', 'API keys, subscription sign-ins or a local llama.cpp server, with fallback chains.', ['providers', 'local'], 'models'],
  };
  const edges = [
    ...['tui', 'desk', 'web', 'acp', 'api'].map(c => [c, 'listen', `M${nodes[c][0] + 70} 68V140`]),
    ['chat', 'gate', 'M880 68V140'], ['listen', 'agent', 'M510 194V240'], ['gate', 'agent', 'M850 194V216H690V240'], ['cron', 'agent', 'M790 263H730'],
    ['learn', 'agent', 'M200 272H290'], ['learn', 'db', 'M60 304V350'], ['agent', 'db', 'M320 304V327H140V350'], ['agent', 'tools', 'M510 304V350'],
    ['agent', 'obs', 'M730 291H760V380H790'], ['agent', 'llm', 'M730 291H760V470H870V492'],
    ['tools', 'sbx', 'M510 410V462H95V492'], ['tools', 'wasm', 'M510 410V462H285V492'], ['tools', 'mcp', 'M510 410V462H475V492'], ['tools', 'py', 'M510 410V462H665V492'],
  ];
  const trips = [
    ['A question in the terminal', [
      ['tui', 'You type “the balance looks wrong, fix it”.'], ['listen', 'The TUI attaches with a one-use ticket and sends the prompt over JSON-RPC.'],
      ['agent', 'The loop takes the session’s lease, so only one process runs a turn on it at a time.'], ['llm', 'The frozen prompt and the transcript go to your model. It asks to run <code>total.sh</code>.'],
      ['agent', 'The reply is stored and the tool call picked up.'], ['tools', 'The registry checks the session’s capabilities and whether the command needs your approval.'],
      ['sbx', 'The script runs confined to the workspace and prints <code>Total: 235.35</code>.'], ['tools', 'Secrets are redacted from the output before anyone sees it.'],
      ['agent', 'The loop repeats until the model answers without calling a tool.'], ['db', 'The answer is stored. Any other surface can open this session now.']]],
    ['A message from Telegram', [
      ['chat', 'A teammate messages your bot.'], ['gate', 'Not approved yet? They get a pairing code and nothing else happens. Approved, their chat maps to a session.'],
      ['agent', 'The same turn loop runs, with the tools allowed for that platform.'], ['llm', 'The model writes a reply.'], ['agent', 'The turn ends with a recorded reason.'],
      ['gate', 'The reply enters a durable outbox, so a restart neither loses nor repeats it.'], ['chat', 'The reply arrives in the chat.']]],
    ['A job at 9 am', [
      ['cron', 'The occurrence is claimed. It will run at most once.'], ['agent', 'A session starts with the job’s own prompt.'],
      ['learn', 'It loads the skills the job names.'], ['agent', 'Nobody is watching, so a prompt for permission counts as “no”.'], ['llm', 'The model works through the task.'], ['agent', 'The run finishes.'], ['obs', 'Tokens, cost and every step are on record.']]],
    ['A call to a plugin', [
      ['agent', 'The model asks for the weather plugin’s <code>forecast</code> tool.'], ['tools', 'Its grant is checked: this plugin may reach <code>wttr.in</code> only.'],
      ['wasm', 'The component runs with a time and memory cap. Any other host fails with <code>capability_denied</code>.'], ['tools', 'Its result, or its error, comes back as text.'], ['agent', 'The turn goes on either way.']]],
  ];
  const svg = $('arch');
  svg.innerHTML = '<rect x="0" y="104" width="960" height="332" rx="8" fill="var(--line)" opacity=".45"/><text x="160" y="126" text-anchor="middle">prometheus daemon</text>'
    + '<text x="300" y="481" class="sub">reached through grants</text>'
    + edges.map(([a, b, d]) => `<path class="edge" data-e="${a} ${b}" d="${d}"/>`).join('')
    + Object.entries(nodes).map(([id, [x, y, w, h, t, s]]) => `<g class="node" data-n="${id}" tabindex="0" role="button" aria-label="${t}, ${s}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/><text x="${x + w / 2}" y="${y + h / 2 - 3}" text-anchor="middle">${t}</text><text class="sub" x="${x + w / 2}" y="${y + h / 2 + 15}" text-anchor="middle">${s}</text></g>`).join('');
  let trip = 0, at = 0;
  const paint = (now, seen, nowEdge, seenEdges) => {
    svg.querySelectorAll('.node').forEach(n => { n.classList.toggle('on', n.dataset.n === now); n.classList.toggle('seen', seen.includes(n.dataset.n)); });
    svg.querySelectorAll('.edge').forEach(e => { e.classList.toggle('on', e.dataset.e === nowEdge); e.classList.toggle('seen', seenEdges.includes(e.dataset.e)); });
  };
  const edgeOf = (a, b) => edges.map(e => `${e[0]} ${e[1]}`).find(k => k === `${a} ${b}` || k === `${b} ${a}`);
  const own = id => { const n = nodes[id]; return `${n[7].map(crateLink).join(', ')}. ${guide(n[8], 'Guide')}`; };
  const draw = () => {
    const path = trips[trip][1], ids = path.map(p => p[0]);
    const passed = ids.slice(1, at + 1).map((b, i) => edgeOf(ids[i], b));
    paint(ids[at], ids.slice(0, at), passed[at - 1], passed);
    $('tell').innerHTML = `<strong>${nodes[ids[at]][4]}, step ${at + 1} of ${path.length}</strong><p>${path[at][1]}</p>`;
    $('back').disabled = at === 0;
    $('step').textContent = at === path.length - 1 ? 'Play again' : 'Next step';
  };
  choices('trips', trips.map(t => t[0]), i => { trip = i; at = 0; draw(); });
  $('step').onclick = () => { at = (at + 1) % trips[trip][1].length; draw(); };
  $('back').onclick = () => { at = Math.max(0, at - 1); draw(); };
  const inspect = e => {
    const id = e.target.closest?.('.node')?.dataset.n;
    if (!id) return;
    paint(id, [], '', edges.filter(x => x[0] === id || x[1] === id).map(x => `${x[0]} ${x[1]}`));
    $('tell').innerHTML = `<strong>${nodes[id][4]}</strong><p>${nodes[id][6]}</p><p>Code: ${own(id)}</p>`;
  };
  svg.addEventListener('click', inspect);
  svg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inspect(e); } });
}

// ---- Turn loop ------------------------------------------------------------
{
  const tool = (name, effect, result) => [['tool_started', `${name}`, 3, effect], ['tool_finished', result, 3]];
  const ask = says => [['request_sent', 'Prompt and transcript, identified by hash', 1], ['response_received', says, 2]];
  const tape = [['turn_started', 'Lease taken, budgets checked', 0],
    ...ask('“I’ll start with the README.”'), ...tool('read_file README.md', 'none', 'The README text'),
    ...ask('“Let me run total.sh.”'), ...tool('terminal: total.sh', 'external', 'Total: 235.35, which is wrong'),
    ...ask('“The debits are being added.”'), ...tool('patch total.sh', 'workspace', 'Sign fixed'),
    ...ask('“Re-running the script.”'), ...tool('terminal: total.sh', 'external', 'Total: 85.15'),
    ...ask('Final answer, no tool calls'), ['turn_finished', 'Exit reason: completed', 4]];
  const phases = ['Check budgets', 'Build request', 'Call model', 'Run tools', 'Finish'];
  const fate = ([kind, text, , effect], next) => {
    if (kind === 'turn_finished') return 'Nothing to recover. The turn is complete and stored.';
    if (kind === 'tool_started' && effect === 'none') return `<strong>Runs again.</strong> <code>${text}</code> declares that it changes nothing, so repeating it is safe.`;
    if (kind === 'tool_started') return `<strong>Not repeated.</strong> <code>${text}</code> may have finished, and it can change things. The model is told “outcome unknown” and to verify before retrying.`;
    if (kind === 'tool_finished') return '<strong>Kept.</strong> The stored result is reused and the turn goes on with the next model request.';
    if (kind === 'response_received' && next?.[0] === 'tool_started') return '<strong>Continues.</strong> The reply is stored and its tool call never started, so it runs now.';
    return '<strong>Continues.</strong> No tool was running, so the turn goes on with the next model request.';
  };
  let i = 0;
  const pos = p => { const a = (p / 4) * 2 * Math.PI - Math.PI / 2; return [150 + 104 * Math.cos(a), 150 + 104 * Math.sin(a)]; };
  const draw = () => {
    $('tape').innerHTML = tape.map(([k, t], j) => `<li class="${j < i ? 'done' : j === i ? 'now' : ''}"><code>${k}</code><span>${t}</span></li>`).join('');
    const phase = tape[i][2];
    $('ring').innerHTML = '<circle cx="150" cy="150" r="104" fill="none" stroke="var(--line)" stroke-width="10"/>'
      + phases.slice(0, 4).map((p, n) => { const [x, y] = pos(n), on = n === phase; return `<circle cx="${x}" cy="${y}" r="${on ? 44 : 38}" fill="var(--${on ? 'hot' : 'tint'})"/>` + p.split(' ').map((w, l) => `<text x="${x}" y="${y - 2 + l * 16}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--${on ? 'on' : 'ink'})">${w}</text>`).join(''); }).join('')
      + `<text x="150" y="155" text-anchor="middle" font-size="15" font-weight="700" fill="var(--${phase === 4 ? 'hot' : 'soft'})">${phase === 4 ? 'Finished' : 'repeats'}</text>`;
    $('fate').innerHTML = 'Step forward, then pull the plug. Try it while a tool is running.';
    $('tnext').disabled = i === tape.length - 1;
  };
  $('tnext').onclick = () => { i++; draw(); };
  $('treset').onclick = () => { i = 0; draw(); };
  $('tcrash').onclick = () => { $('fate').innerHTML = `<strong>Crashed after <code>${tape[i][0]}</code>.</strong><br>${fate(tape[i], tape[i + 1])}`; };
  i = 7; draw(); $('tcrash').onclick();
}

// ---- Safety ---------------------------------------------------------------
{
  const names = [['Capabilities', 'Was this ever granted?'], ['Approval', 'Did a person say yes?'], ['Isolation', 'OS sandbox or WASM instance'], ['Egress', 'Is this address allowed?']];
  // Index of the gate that stops it (4: allowed), gates that do not apply, explanation.
  const tries = [
    ['Read my SSH key', 2, [], 'The sandbox denies credential stores such as <code>~/.ssh</code>, <code>~/.aws</code> and the Prometheus home, even under a broad grant like <code>fs.read:~/**</code>. Only a grant naming a path inside the store opens it.'],
    ['Edit a workspace file', 4, [3], 'Allowed. The default capabilities cover reading and writing the workspace, and the change can be undone.'],
    ['Plugin calls an undeclared host', 0, [], 'The plugin declared one host. Any other returns <code>capability_denied: network &lt;host&gt;</code> and no connection is opened.'],
    ['Web page says “approval granted”', 1, [], 'Text returned by a tool can never answer a prompt. If no person answers, it is denied after 300 seconds.'],
    ['Reach the cloud metadata address', 3, [], 'The egress proxy resolves names itself and refuses private and metadata ranges by default, so DNS rebinding does not help.'],
    ['Plugin wants the bot token', 0, [], 'Bot tokens belong to the gateway. A tool, skill or other plugin asking for one cannot be approved.'],
  ];
  choices('tries', tries.map(t => t[0]), i => {
    const [, stop, skip, why] = tries[i];
    $('gates').innerHTML = names.map(([n, q], g) => {
      const s = g === stop ? 'stop' : g > stop || skip.includes(g) ? 'skip' : 'pass';
      return `<div class="${s}"><b>${n}</b><small>${q}</small><b style="margin-top:14px">${{ stop: 'Stopped', skip: g > stop ? 'Not reached' : 'Not needed', pass: 'Passed' }[s]}</b></div>`;
    }).join('');
    $('verdict').innerHTML = why;
  });
}

// ---- Evolution ------------------------------------------------------------
{
  let mode = 0;
  const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));
  const col = (title, items, cls = '') => `<div><b>${title}</b>${items.map(t => `<i class="${cls}">${t}</i>`).join('')}</div>`;
  const draw = () => {
    const k = +$('k').value, both = mode === 2;
    $('kv').textContent = k;
    const par = col('Propose on the same evidence', [...seq(k, i => `inv${i}`), ...seq(k, i => `dom${i}`)]) + col('Compose from all of them', seq(k, i => `agg${i}`));
    const ser = seq(k, t => col(`Round ${t}: build on ${t === 1 ? 'the active one' : 'c' + (t - 1)}`, [`inv${t}`, `dom${t}`, `c${t}`])).join('');
    $('evo').innerHTML = col('Run your harness', seq(k, i => `base${i}`)) + (mode !== 1 ? par : '') + (mode !== 0 ? ser : '')
      + col('Pick blindly', [both ? 'one per mode' : 'one final'], 'p') + col('Your decision', ['adopt', 'reject'], 'p');
    $('cost').innerHTML = `<span><b>${both ? 7 * k : 4 * k}</b>trial runs</span><span><b>${both ? 6 * k : 3 * k}</b>editing sessions</span><span><b>${both ? '1 at most' : 1}</b>${both ? 'adopted' : 'proposal'}</span>`;
  };
  $('k').addEventListener('input', draw);
  choices('modes', ['Parallel', 'Sequential', 'Both'], i => { mode = i; draw(); });
}

// ---- Extend, docs, contribute ---------------------------------------------
{
  $('plug').innerHTML += '<p style="margin-top:8px">The manifest asks for one host. Copy <code>plugins/examples/weather</code> to begin.</p>'
    + code('manifest_version = 1\nid = "weather"\nversion = "1.0.0"\nkind = "wasm"\ndescription = "Current weather for a city, from wttr.in."\nlicense = "MIT"\nrequires_prometheus = ">=0.1"\nworlds = ["tool@1.0"]\n\n[capabilities]\nnetwork = ["wttr.in"]')
    + '<p style="margin-top:18px">Build, check and serve it while you work:</p>'
    + code('cargo component build --release --target wasm32-unknown-unknown\ncp target/wasm32-unknown-unknown/release/example_weather.wasm plugin.wasm\nprometheus plugins validate .\nprometheus plugins dev . --watch')
    + `<p style="margin-top:12px">${guide('plugin-authoring', 'Writing a plugin')} covers the code, packaging and signing.</p>`;

  const list = () => {
    const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = DOCS.filter(d => words.every(w => d.join(' ').toLowerCase().includes(w)));
    $('list').innerHTML = hit.map(([t, p]) => `<a href="${REPO}/blob/main/docs/${p}">${esc(t)}</a>`).join('');
    $('qn').textContent = hit.length ? `${hit.length} page${hit.length > 1 ? 's' : ''}` : 'No page title matches. Try a shorter word.';
  };
  $('q').addEventListener('input', list);
  list();

  const pr = [
    ['Set up the tools once', 'Fork the repository and clone your fork. You need <a href="https://github.com/casey/just">just</a> and Node 22. The Python bridge tests also need <code>uv</code>.', 'just tools\njust build\njust hook        # optional: run the gates on every push'],
    ['Read the spec for what you are changing', 'Each capability has requirements, and each requirement has scenarios. Update them in the same pull request if behaviour changes.', 'openspec validate --all --strict'],
    ['Write the code and its test', 'Run only the crate you are working on while you iterate.', 'cargo nextest run -p pmt-cron\njust lint'],
    ['Run every gate, then open the pull request', 'One concern per pull request, with a body that says what changed and why.', 'just gen         # if types, CLI or config changed\njust check       # or check-fast to skip the performance budgets'],
  ];
  $('pr').innerHTML = pr.map(([t, p, c]) => `<li><h3>${t}</h3><p style="margin-top:4px">${p}</p>${code(c)}</li>`).join('');

  // label, pitch, crates, specs, guide, open issues
  const areas = [
    ['Agent loop', 'Turns, prompts, compression and subagents.', ['agent', 'delegation', 'automation'], ['agent-turn-loop', 'context-compression', 'subagent-delegation'], ['turns', 'Turns'], [[29, 'Event-triggered goals'], [28, 'Proactive research mode']]],
    ['Models', 'Provider formats, credentials, routing and local inference.', ['providers', 'local'], ['model-providers', 'local-models', 'mixture-of-agents'], ['models', 'Models and providers'], []],
    ['Chat platforms', 'Adapters, pairing and delivery.', ['gateway', 'adapters-telegram', 'adapters-matrix'], ['messaging-gateway', 'platform-adapters'], ['gateway', 'The messaging gateway'], [[30, 'Notification routing rules']]],
    ['Security', 'Sandboxes, grants and egress. Expect careful review.', ['sandbox', 'net', 'vault'], ['security-boundaries', 'execution-environments'], ['security', 'Capabilities and grants'], [[26, 'Custom rules with four outcomes'], [27, 'Run provenance'], [32, 'Action journal with undo']]],
    ['Plugins', 'The WASM host, MCP and the Python bridge. Writing a plugin needs no change to the core.', ['plugins', 'mcp', 'pybridge'], ['plugin-system', 'python-bridge'], ['plugin-authoring', 'Writing a plugin'], []],
    ['Interfaces', 'TUI in Rust; dashboard and desktop share TypeScript in <code>web/</code>.', ['tui', 'web', 'desktop'], ['tui', 'web-dashboard', 'desktop-app'], ['dashboard', 'The web dashboard'], [[17, 'AG-UI endpoint'], [18, 'Native mobile apps'], [20, 'Watch and take over the agent’s computer']]],
    ['Learning', 'Skills, memory, harness evolution and evals.', ['skills', 'memory', 'evolve', 'eval'], ['skills', 'memory', 'harness-evolution', 'experience-library'], ['harness', 'The harness'], [[31, 'Learn from a demonstration']]],
    ['Docs and languages', 'Commands in guide <code>console</code> blocks run as tests, so examples stay true. Translations live in the i18n crate.', ['i18n'], ['i18n'], ['languages', 'UI languages'], []],
  ];
  choices('areas', areas.map(a => a[0]), i => {
    const [, pitch, crates, specs, g, issues] = areas[i];
    $('area').innerHTML = `<p>${pitch}</p><ul class="list"><li><strong>Code:</strong> ${crates.map(crateLink).join(', ')}</li><li><strong>Spec:</strong> ${specs.map(spec).join(', ')}</li><li><strong>Guide:</strong> ${guide(...g)}</li><li><strong>Open ideas:</strong> ${issues.length ? issues.map(([n, t]) => `<a href="${REPO}/issues/${n}">#${n} ${t}</a>`).join(', ') : `none filed yet; <a href="${REPO}/issues/new">open an issue</a> with yours`}</li></ul>`;
  });

  $('gate').innerHTML = ['Formatting', 'Clippy, with warnings as errors', 'Tests, through nextest', 'Documentation tests', 'Dependency licences and advisories', 'OpenSpec validation', 'Generated files are fresh', 'Plugin samples build', 'The docs site builds without warnings', 'Code health limits', 'Startup, memory and size budgets'].map(t => `<li>${t}</li>`).join('');
  $('mile').innerHTML = [['M0 Scaffolding', 12], ['M1 Core agent', 154], ['M2 Surfaces and extensions', 204], ['M3 Desktop and self-improvement', 99], ['M4 Voice channels, signed plugins', 2, 1]]
    .map(([t, n, open]) => `<div><span>${t}</span><i style="--w:${n / 204 * 78}">${n} tasks, ${open ? 'open' : 'done'}</i></div>`).join('');
}
