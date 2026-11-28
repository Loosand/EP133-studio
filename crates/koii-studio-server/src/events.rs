use serde_json::{json, Value};
use std::collections::VecDeque;
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::broadcast;

#[derive(Default)]
struct Snapshot {
    history: VecDeque<Value>,
    pass: Option<Value>,
}

#[derive(Clone)]
pub struct Events {
    snapshot: Arc<Mutex<Snapshot>>,
    sender: broadcast::Sender<Value>,
}

impl Events {
    pub fn new() -> Self {
        let (sender, _) = broadcast::channel(2000);
        Self {
            snapshot: Arc::default(),
            sender,
        }
    }

    pub fn subscribe(&self) -> broadcast::Receiver<Value> {
        self.sender.subscribe()
    }

    pub fn state(&self) -> (VecDeque<Value>, Option<Value>) {
        let snapshot = lock(&self.snapshot);
        (snapshot.history.clone(), snapshot.pass.clone())
    }

    pub fn publish(&self, kind: &str, mut event: Value) {
        event["type"] = json!(kind);
        event["time"] = json!(timestamp());
        match kind {
            "activity" | "connection" | "pass" | "stopped" => {
                let mut snapshot = lock(&self.snapshot);
                match kind {
                    "pass" => snapshot.pass = Some(event.clone()),
                    "stopped" => snapshot.pass = None,
                    _ => {
                        if snapshot.history.len() == 100 {
                            snapshot.history.pop_front();
                        }
                        snapshot.history.push_back(event.clone());
                    }
                }
                let _ = self.sender.send(event);
            }
            _ => {
                let _ = self.sender.send(event);
            }
        }
    }
}

pub fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
}

pub fn timestamp() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs_f64()
}
