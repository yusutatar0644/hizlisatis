# HizliPOS — kendi deposunda çalışır (G37). Çatıdaki check-hizlipos bunu çağırır.
.PHONY: help install check marka test tip birim e2e build run paket kare

ELECTRON := node_modules/.bin/electron
# Birim testleri Electron'un Node'unda koşar: yerel modüller (better-sqlite3,
# serialport) Electron'a göre derlenir.
VITEST := ELECTRON_RUN_AS_NODE=1 $(ELECTRON) node_modules/vitest/vitest.mjs

help: ## Hedefleri listeler
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-10s %s\n", $$1, $$2}'

install: ## Bağımlılıkları kurar, commit kancasını bağlar
	git config core.hooksPath .githooks
	npm ci

marka: ## Marka bekçisi (Y9): depo dosyaları ve commit mesajları
	node araclar/marka-bekcisi.mjs

tip: ## Tip denetimi
	npx tsc -p tsconfig.json --noEmit
	npx tsc -p tsconfig.node.json --noEmit

birim: ## Vitest (Electron'un Node'unda) ve araç testleri
	$(VITEST) run
	node --test araclar/

build: ## Ana süreç, köprü ve ekranı derler
	npx electron-vite build

e2e: build ## Playwright ile Electron testleri
	npx playwright test

test: birim

check: marka tip birim e2e ## Bütün kapılar (G40)
	node araclar/marka-bekcisi.mjs --dizin out
	@echo "✔ hizlipos check temiz"

kare: build ## Hızlı Satış kareleriyle piksel karşılaştırması (dotnet ve yerel Core ister; check'e girmez)
	node araclar/kare-karsilastir.mjs

run: ## Geliştirme kipinde açar
	npx electron-vite dev

paket: build ## Windows x64 kurulum dosyası (release/); macOS'ta da üretilir
	rm -rf release
	npx electron-builder --win --x64
	# Kurulum dosyası sıkıştırılmıştır; içeriği açılmış kopyada taranır (Y9).
	node araclar/marka-bekcisi.mjs --dizin release/win-unpacked
