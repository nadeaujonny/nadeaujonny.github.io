---
layout: default
title: Access Review – Who Can Do What, and What Should Not Sit with One Person
description: "A browser tool for a user access review: finds people who hold both halves of a control, people who left but still have access, unused and shared accounts, then works out the fewest role removals that fix each person. Checked against Python on 60 test companies."
stack:
  - JavaScript
  - Python
  - Access control
  - ERP
  - Claude
---

<a href="/projects/" class="back-to-projects btn" aria-label="Back to projects page">&larr; Back to Projects</a>

<h1>Access Review – Who Can Do What, and What Should Not Sit with One Person</h1>

<blockquote>
  <p>In the sample company, 19 people can do something that should take two: set up a vendor and pay it, or approve their own purchase. The tool finds all 25 conflicts and shows that 19 role removals clear every one. Eleven of them trace back to two old roles that break a rule by themselves, so splitting those two roles fixes more than chasing people one at a time.</p>
</blockquote>

<div>
{% include tech-badges.html %}
{% include project-callout.html label="Try it" text="<a href='/projects/access-review/app/'>Open Access Review</a> · runs in your browser with a made-up company, nothing to install, files never leave your computer" %}
</div>

<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:0 0 1.5em">
  <img src="/projects/access-review/assets/overview.jpg" alt="Overview screen: 160 accounts and 245 role assignments, 25 rule conflicts on 19 people, 7 accounts for people who left, 10 not used in 90 days" width="1280" height="860" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/access-review/assets/conflicts.jpg" alt="Rule conflicts screen: conflicts counted by rule, and the two roles that break a rule by themselves with the number of people who hold each" width="1280" height="860" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/access-review/assets/person.jpg" alt="One person with three conflicts, the roles each half comes from, and a suggestion that removing one role clears all three" width="1280" height="860" loading="lazy" style="width:100%;height:auto;border-radius:6px">
  <img src="/projects/access-review/assets/review.jpg" alt="Manager review screen: each person's roles with marks against the ones in question and a keep or remove choice for every line" width="1280" height="860" loading="lazy" style="width:100%;height:auto;border-radius:6px">
</div>

<details open>
  <summary><strong>What it does</strong></summary>
  <div>
  <ul>
    <li><strong>Rule conflicts:</strong> you list pairs of permissions one person should not hold together. It finds everyone who holds both, and shows which role gives them each half.</li>
    <li><strong>The smallest fix:</strong> for each person it finds the fewest roles to remove that clears all of their conflicts. In the sample one person has three conflicts and removing one role clears all three. When two fixes are the same size, it takes away the role that person's own department uses least.</li>
    <li><strong>Roles that are the problem:</strong> a role that holds both halves of a rule can't be fixed person by person. Those are listed with how many people hold them.</li>
    <li><strong>Accounts:</strong> people who left but still have access, active accounts nobody has signed in to for 90 days, and accounts that look shared or have no manager on file. Someone who started last week is not called unused.</li>
    <li><strong>A role from another department:</strong> the one engineer with an accounts payable role, usually left over from a transfer.</li>
    <li><strong>Accepted on purpose:</strong> a small team sometimes has to let one person hold both halves. Type what other check covers the risk and the conflict moves to a list of accepted exceptions, with the reason on file.</li>
    <li><strong>Manager review:</strong> each manager gets their people's roles with marks on the lines in question, chooses keep or remove, and the tool writes the list of changes to make. Work can be saved to a file and opened again later.</li>
  </ul>
  </div>
</details>

<details open>
  <summary><strong>What the sample shows</strong></summary>
  <div>
  <ul>
    <li>25 conflicts on 19 people, out of 160 accounts and 245 role assignments.</li>
    <li>Two old roles cause 11 of the 25. One lets its 4 holders order goods, approve the order and record that the goods arrived.</li>
    <li>7 accounts belong to people who have left. One of them is not in the user list at all, which is how accounts get missed.</li>
    <li>10 active accounts have not been used in 90 days, 2 of them never. 3 accounts are shared or have no one answering for them.</li>
    <li>In all, 33 of 245 role assignments have a reason against them. That is the short list a manager needs, in place of reading all 245.</li>
  </ul>
  </div>
</details>

<details>
  <summary><strong>How I know it is right</strong></summary>
  <div>
  <ul>
    <li><strong>A second build in Python:</strong> every test was written again in Python. On 60 random companies (2,326 users, 3,738 role assignments) built so that conflicts are common, the two agree on all 1,866 conflicts, the fix for all 990 people, and every account finding.</li>
    <li><strong>The fixes are checked by doing them:</strong> each suggested removal is applied and the person is tested again. No conflict is left, and putting any one role back brings a conflict back, so none of the removals was unnecessary.</li>
    <li><strong>Planted problems:</strong> the sample company has known problems planted in it. The tool finds every one, and flags nobody for a conflict who wasn't planted.</li>
    <li>6 tests in all, plus the Python answer key.</li>
  </ul>
  <p><a href="https://github.com/nadeaujonny/nadeaujonny.github.io/tree/main/projects/access-review">Code and tests on GitHub</a>. Built with Claude. This is a personal project, separate from the tools I built at work.</p>
  </div>
</details>

<details>
  <summary><strong>Limits</strong></summary>
  <div>
  <ul>
    <li>The company, people and roles are made up, and the problems were planted. That shows the tests work as built. It says nothing about how common these problems are.</li>
    <li>The rules are only as good as the list you give it. It does not know which pairs of permissions matter in your system.</li>
    <li>It reads exported files. It does not connect to an ERP or change anyone's access.</li>
    <li>A suggested removal is where the manager's review starts. It is not a decision.</li>
    <li>"Looks shared" goes by the account name, so it will miss a shared account with a person's name on it.</li>
  </ul>
  </div>
</details>
