# Blockchain Voting System — Presentable Simulator

This is a refined, focused version of the Blockchain Voting Simulator.
It emphasizes the core working flow: registration → voting → block confirmation → results.

## How to use
1. Open `index.html` in a modern browser.
2. Admin:
   - Set phase (Registration → Voting → Ended).
   - Register voters (use simple addresses like `0xA1`, `student1`, etc.).
   - Add candidates.
   - Click **Mine Pending Votes** to create a block that confirms queued votes.
3. Voters:
   - Enter your registered address in the login box and click **Login**.
   - Select a candidate and click **Cast Vote** (works only in Voting phase).
4. Results update after blocks are mined.

## Notes
- This is an in-browser simulator for presentations — it focuses on the working flow and clarity.
- No external networks, no private keys, and no production security measures.

