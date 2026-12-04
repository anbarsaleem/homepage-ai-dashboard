# rex-metrics

A small exporter for the **Rex Agents** card. It reads your [Rex](https://www.superlogical.com/rex) server with the `rex` CLI and writes Prometheus metrics to node_exporter's textfile collector:

| Metric | Meaning |
|---|---|
| `rex_up` | 1 if the Rex server answered |
| `rex_sessions`, `rex_panes` | sessions and panes on the server |
| `rex_agents{state}` | panes reporting each program state: `idle`, `working`, `blocked` (waiting on you), `done`, `error` |
| `rex_agent_state{session,pane,app,state,kind}` | one series per status record, from Rex's program status protocol (OSC 7501) |
| `rex_agent_state_since_timestamp_seconds` | when that record last changed |
| `rex_pane_memory_bytes`, `rex_pane_cpu_seconds_total`, `rex_pane_processes` | resource use of everything running in each pane |
| `local_model_up`, `local_model_health_latency_seconds`, `local_model_slots_busy` | whether your local LLM server (llama.cpp `/health` and `/slots`) is reachable and busy |

Agents such as Claude Code report their state to Rex on their own once `rex skill setup` has run.

## Requirements

- `rex`, `jq`, `curl`, `bash`, and a `ps` that supports `-o times` (procps-ng)
- node_exporter started with `--collector.textfile.directory=<dir>`
- It runs as the account that owns the Rex server, so it can reach that server's socket

## Configuration

Environment variables, all optional:

| Variable | Default | Meaning |
|---|---|---|
| `REX_METRICS_DIR` | `/var/lib/node_exporter/textfile` | textfile collector directory (must be writable by the Rex account) |
| `REX_METRICS_INTERVAL` | `15` | seconds between passes |
| `LOCAL_LLM_BASE` | `http://localhost:8080` | base URL of your llama.cpp server |
| `LOCAL_LLM_NAME` | `local` | value of the `target` label on the `local_model_*` metrics |

Run `rex-metrics --once` to write a single pass and check the output.

## Running it as a service

systemd (user service of the Rex account, with lingering on):

```ini
# ~/.config/systemd/user/rex-metrics.service
[Unit]
Description=Rex agent metrics for node_exporter
After=rex.service

[Service]
ExecStart=/usr/local/bin/rex-metrics
Restart=always

[Install]
WantedBy=default.target
```

OpenRC (Alpine), running as the Rex account `agent` with uid 1000:

```sh
#!/sbin/openrc-run
name="rex-metrics"
supervisor=supervise-daemon
command=/usr/local/bin/rex-metrics
command_user="agent:agent"
supervise_daemon_args="-e XDG_RUNTIME_DIR=/run/user/1000 -e HOME=/home/agent"
depend() { need node-exporter; }
```

## Prometheus labels used by the dashboard cards

The **Hardware** card hides containers from the temperature query with `role!="container"`, because LXC containers report their host's sensors. Give your scrape targets a `role` label, for example:

```yaml
- targets: ['192.168.1.20:9100']
  labels:
    instance: 'pve'
    role: 'hypervisor'
- targets: ['192.168.1.21:9100']
  labels:
    instance: 'metrics'
    role: 'container'
```

Without the label the query still works; it just includes containers.
