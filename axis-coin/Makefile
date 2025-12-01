SHELL := /usr/bin/env bash

.PHONY: install lint test build docs receipts

install:
	pnpm install

lint:
	pnpm --filter @axis/token-cli --if-present lint
	pnpm --filter @axis/token-sdk-ts --if-present lint
	pnpm --filter @axis/token-sdk-py --if-present lint
	pnpm --filter @axis/token-docs --if-present lint

test:
	pnpm --filter @axis/token-cli --if-present test
	pnpm --filter @axis/token-sdk-ts --if-present test
	pnpm --filter @axis/token-sdk-py --if-present test
	pnpm --filter @axis/token-programs --if-present test

build:
	pnpm --filter @axis/token-cli --if-present build
	pnpm --filter @axis/token-docs --if-present build

docs:
	pnpm --filter @axis/token-docs --if-present docs:build

receipts:
	@echo "Receipts stored in receipts/ (override with AXIS_TOKEN_RECEIPT_PATH)"
