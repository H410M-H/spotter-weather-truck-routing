.PHONY: setup backend frontend test build

setup:
	cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/python manage.py migrate && .venv/bin/python manage.py seed_routes
	cd frontend && npm install

backend:
	cd backend && .venv/bin/python manage.py runserver

frontend:
	cd frontend && npm run dev

test:
	cd backend && .venv/bin/python manage.py test
	cd frontend && npm test

build:
	cd frontend && npm run build
