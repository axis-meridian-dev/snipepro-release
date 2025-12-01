SHELL := /usr/bin/env bash

.PHONY: setup lint lint-rust lint-node lint-python lint-flutter test test-rust test-node test-python test-flutter build release docs fmt fmt-rust fmt-node fmt-python fmt-flutter windows-installer

setup:
	pnpm -w install
	cargo fetch
	python -m pip install --upgrade pip
	pip install -r requirements.txt
	flutter --version

fmt: fmt-rust fmt-node fmt-python fmt-flutter

fmt-rust:
	cargo fmt

fmt-node:
	pnpm -w exec prettier --write "**/*.{ts,tsx,js,jsx,json,md}"

fmt-python:
	ruff format .

fmt-flutter:
	dart format --set-exit-if-changed axis/apps/mobile/axis-snipepro-flutter

lint: lint-rust lint-node lint-python lint-flutter

lint-rust:
	cargo clippy --all-targets --all-features -- -D warnings

lint-node:
	pnpm -w lint

lint-python:
	ruff check .
	mypy axis-coin/packages/token-sdk-py

lint-flutter:
	dart analyze axis/apps/mobile/axis-snipepro-flutter

docs:
	(cd axis-coin && pnpm --filter /token-docs --if-present docs:build)

build:
	cargo build --workspace
	pnpm -r --if-present build
	flutter build apk --debug --dart-define=AXIS_ENV=dev --target=lib/main.dart --project-dir axis/apps/mobile/axis-snipepro-flutter

release:
	cargo build --release --workspace
	pnpm --filter @axis/engine run build
	pnpm --filter @axis/desktop run tauri:build
	flutter build apk --release --project-dir axis/apps/mobile/axis-snipepro-flutter

test: test-rust test-node test-python test-flutter

test-rust:
	cargo test --workspace

test-node:
	pnpm -w test

test-python:
	pytest -q

test-flutter:
	flutter test axis/apps/mobile/axis-snipepro-flutter
windows-installer:
ifeq ($(OS),Windows_NT)
	pwsh -NoLogo -NoProfile -File scripts/build-windows-installer.ps1
else
	@echo "windows-installer target is only available on Windows."
endif

