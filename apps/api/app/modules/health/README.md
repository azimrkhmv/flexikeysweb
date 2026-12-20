# health
Is the server alive, and do its database and Redis answer?
- Addresses (without /api/v1): /healthz, the process is up (Docker and deploy.sh ask it); /readyz, the database and Redis
  answer too, else 503.
- The admin console shows the same checks (`service.CHECKS`).
- A check waits at most 3 seconds and uses its own connection.
