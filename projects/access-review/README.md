# Access Review

Browser tool for a user access review. Load users, role assignments, what each role can do, and the pairs of permissions no one person should hold. It finds rule conflicts and the fewest role removals that fix each person, accounts for people who left, unused and shared accounts, and runs the manager review.

Try it: https://nadeaujonny.github.io/projects/access-review/app/  
Write-up: https://nadeaujonny.github.io/projects/access-review/

- `app/core.js`: every test, as plain functions with no page code
- `app/app.js`, `index.html`, `style.css`: the screens
- `tests/answer_key.py`: a second build of every test in Python, run on 60 random companies
- `tests/make_sample.mjs`: builds the made-up company and `truth.json`, the list of problems planted in it
- `tests/core.test.mjs`: `node --test tests/core.test.mjs`

The sample company, people and roles are made up.
