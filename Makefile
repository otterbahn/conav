PYTHON := .venv/bin/python -W ignore
JOBS   := 6

.PHONY: setup fetch align scores build notices test dev

setup:
	uv venv --python 3.11 .venv
	VIRTUAL_ENV=.venv uv pip install -r pipeline/pyproject.toml
	npm --prefix web install

fetch:
	$(PYTHON) pipeline/fetch.py

align:
	$(PYTHON) pipeline/catalogue.py | \
		xargs -n 1 -P $(JOBS) $(PYTHON) pipeline/align.py
	$(PYTHON) pipeline/read_rwc.py

scores:
	$(PYTHON) pipeline/scores.py

build:
	$(PYTHON) pipeline/build.py

notices:
	$(PYTHON) pipeline/make_notices.py

test:
	$(PYTHON) pipeline/test_harmony.py

dev:
	npm --prefix web run dev
