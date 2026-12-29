//! Compaction notices in a messaging chat served by the real daemon
//! (spec: context-compression, Compaction progress notices and context
//! pressure gauge; Idle compaction): an automatic compaction is silent in
//! the chat by default and announced with `compression.progress_notices`.

#![cfg(feature = "gateway")]

mod common;

use std::path::Path;
use std::time::Duration;

use self::common::gateway::{Daemon, gateway_home_with, send, texts, wait, wait_said};

/// The end of each long answer. The platform takes 4,096 characters a
/// message, so an answer arrives in two parts; only the last one has this.
const ANSWER_END: &str = "end of notes";

/// `q1`..`q4` get ~1,500-token answers; anything else (the summary
/// request too) gets `fast done`.
fn rules() -> String {
    format!(
        "[[rule]]\nuser_regex = '^q[0-9]$'\ntext = \"{}{ANSWER_END}\"\nrepeat = true\n\n\
         [[rule]]\nrepeat = true\ntext = \"fast done\"\n",
        "long notes ".repeat(550),
    )
}

const CONFIG: &str = "\n[models.\"mock/mock\"]\ncontext_window = 16000\n\n\
                      [compression]\nidle_compact_after_secs = 3600\n";

/// The `compression.committed` lines of the default profile's live
/// trajectories.
fn compactions(home: &Path) -> Vec<String> {
    std::fs::read_dir(home.join("profiles/default/trajectories"))
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| std::fs::read_to_string(entry.path()).ok())
        .flat_map(|text| {
            text.lines()
                .filter(|l| l.contains("\"compression.committed\""))
                .map(str::to_owned)
                .collect::<Vec<_>>()
        })
        .collect()
}

/// Ages the chat's four exchanges by two hours, once all are stored (an
/// answer can reach the chat before its row reaches the store).
fn two_hours_pass(home: &Path) {
    let db = rusqlite::Connection::open(home.join("profiles/default/state.db")).unwrap();
    db.busy_timeout(Duration::from_secs(10)).unwrap();
    wait("the stored answers", Duration::from_secs(30), || {
        db.query_row(
            "SELECT count(*) FROM messages WHERE role = 'assistant'",
            [],
            |row| row.get::<_, i64>(0),
        )
        .unwrap()
            == 4
    });
    db.execute(
        "UPDATE messages SET created_at = created_at - 2 * 3600 * 1000",
        [],
    )
    .unwrap();
}

/// Four long exchanges, a pause, then a message that compacts first
/// (trigger `idle`). The pause is written into the store, not slept: a
/// threshold short enough to sleep through could also pass between two
/// exchanges on a slow runner.
fn idle_compaction(home: &Path) {
    // Whole answers, not messages: counting every part made the wait below
    // depend on polling between the two parts of an answer.
    let answers = |home: &Path| {
        texts(home, "default")
            .iter()
            .filter(|t| t.contains(ANSWER_END))
            .count()
    };
    for (n, q) in ["q1", "q2", "q3", "q4"].iter().enumerate() {
        send(home, "default", "u1", q);
        wait("the answer", Duration::from_mins(1), || {
            answers(home) == n + 1
        });
    }
    assert_eq!(
        compactions(home),
        [""; 0],
        "nothing compacts before the pause"
    );
    two_hours_pass(home);
    send(home, "default", "u1", "back again");
    wait_said(home, "default", "fast done");
    // The trajectory has its own writer thread, which can trail the chat.
    wait(
        "the idle compaction in the trajectory",
        Duration::from_secs(30),
        || compactions(home).iter().any(|c| c.contains("\"idle\"")),
    );
}

/// Scenario: Silent on chat by default.
#[test]
fn an_automatic_compaction_posts_nothing_to_the_chat_by_default() {
    let home = gateway_home_with(&rules(), CONFIG);
    let home = home.path();
    let daemon = Daemon::start(home);
    idle_compaction(home);
    let said = texts(home, "default");
    assert!(
        !said.iter().any(|t| t.contains("ompact")),
        "no compaction status in the chat: {said:?}"
    );
    daemon.stop(home);
}

#[test]
fn progress_notices_announce_the_idle_compaction() {
    let home = gateway_home_with(&rules(), &format!("{CONFIG}progress_notices = true\n"));
    let home = home.path();
    let daemon = Daemon::start(home);
    idle_compaction(home);
    wait_said(home, "default", "Compacting the context after a long pause");
    wait_said(home, "default", "Context compacted (idle)");
    daemon.stop(home);
}
