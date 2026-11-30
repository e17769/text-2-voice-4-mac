.PHONY: up down logs open
up:
	docker compose up -d --build
	@open http://localhost:$${PORT:-48217} 2>/dev/null || true
down:
	docker compose down
logs:
	docker compose logs -f
open:
	open http://localhost:$${PORT:-48217}
