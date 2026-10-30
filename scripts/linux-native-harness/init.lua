local P = "/tmp/tycho-linux-regression/probe bin/toolbar-process-probe"
local CAP = "/tmp/tycho-linux-regression/fixture/cap dir ü"
local function show(tag, r)
  tycho.ui.notify(tag .. " outcome=" .. tostring(r.outcome) .. " exit=" .. tostring(r.exitCode)
    .. " out=" .. tostring(r.stdout and #r.stdout) .. " err=" .. tostring(r.stderr and #r.stderr)
    .. " trunc=" .. tostring(r.stdoutTruncated) .. "/" .. tostring(r.stderrTruncated), "info")
end
local function try(tag, opts)
  local ok, r = pcall(tycho.process.run, opts)
  if ok then show(tag, r) else tycho.ui.notify(tag .. " error", "warning") end
end
local function cmd(id, label, fn) tycho.commands.register({ id = "personal.lr-" .. id, label = "LR Lua " .. label, run = fn }) end
cmd("capture", "Capture", function() try("capture", { executable = P, args = { "capture-file", "/tmp/tycho-linux-regression/lua-capture.bin", "", "two words", 'quote " inside', "trailing\\", "ünï 日本 ✓" }, cwd = CAP }) end)
cmd("env", "Env", function()
  local r = tycho.process.run({ executable = P, args = { "environment" }, outputPolicy = "capture" })
  local names = {}
  for line in (r.stdout or ""):gmatch("[^\n]+") do names[#names + 1] = line:match("^([^=]+)") end
  tycho.ui.notify("env " .. table.concat(names, ","), "info")
end)
cmd("exit", "Exit", function() try("exit", { executable = P, args = { "exit", "7" } }) end)
cmd("big", "Big", function() try("big", { executable = P, args = { "output", "200000", "70000" }, outputPolicy = "capture" }) end)
cmd("discard", "Discard", function() try("discard", { executable = P, args = { "output", "200000", "10" } }) end)
cmd("timeout", "Timeout", function() try("timeout", { executable = P, args = { "wait" }, timeoutMs = 1000 }) end)
cmd("cancel", "Cancel", function() try("cancel", { executable = P, args = { "descendant", "/tmp/tycho-linux-regression/lua-desc.pid" }, timeoutMs = 60000 }) end)
cmd("missing", "Missing", function() try("missing", { executable = "/nonexistent/probe", args = {} }) end)
cmd("badcwd", "Badcwd", function() try("badcwd", { executable = P, args = { "exit", "0" }, cwd = "/nonexistent/dir" }) end)
cmd("relative", "Relative", function() try("relative", { executable = "toolbar-process-probe", args = { "exit", "0" } }) end)
cmd("budget", "Budget", function()
  local n = 0
  for i = 1, 10 do
    local ok = pcall(tycho.process.run, { executable = P, args = { "exit", "0" } })
    if ok then n = n + 1 else break end
  end
  tycho.ui.notify("budget completed=" .. n, "info")
end)
cmd("context", "Context", function(ctx)
  local keys = {}
  for k, v in pairs(ctx) do keys[#keys + 1] = k end
  table.sort(keys)
  tycho.ui.notify("context " .. table.concat(keys, ","), "info")
end)
tycho.commands.register({ id = "personal.lr-selected", label = "LR Lua Needs Selection", run = function() end,
  visible = function(context) return context.selectionCount > 0 end })
