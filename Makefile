SHELL := /usr/bin/env bash

.PHONY: setup fmt lint test build release docs

setup:
	$(MAKE) -C axis-crypto-snipepro setup

fmt:
	$(MAKE) -C axis-crypto-snipepro fmt

lint:
	$(MAKE) -C axis-crypto-snipepro lint

test:
	$(MAKE) -C axis-crypto-snipepro test

build:
	$(MAKE) -C axis-crypto-snipepro build

release:
	$(MAKE) -C axis-crypto-snipepro release

docs:
	$(MAKE) -C axis-crypto-snipepro docs

