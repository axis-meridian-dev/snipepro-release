use once_cell::sync::Lazy;
use rand::SeedableRng;
use rand_chacha::ChaCha20Rng;
use std::sync::Mutex;

static FALLBACK_SEED: Lazy<Mutex<u64>> = Lazy::new(|| Mutex::new(42));

pub fn rng_from_seed(seed: Option<u64>) -> ChaCha20Rng {
    let seed = seed.unwrap_or_else(|| {
        let mut guard = FALLBACK_SEED.lock().expect("seed mutex poisoned");
        *guard = guard.wrapping_mul(1664525).wrapping_add(1013904223);
        *guard
    });
    ChaCha20Rng::seed_from_u64(seed)
}

pub fn reseed(seed: u64) {
    if let Ok(mut guard) = FALLBACK_SEED.lock() {
        *guard = seed;
    }
}
