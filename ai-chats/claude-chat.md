# Claude chat — CIN checker project

Share link: https://claude.ai/share/cd415b3c-69e1-4893-9e91-09d29f68626d

## Me

CIN checker
Thank you for applying to FileSure. This is your take-home project: one task, about 3 hours.
FileSure (filesure.in) holds the official records of every Indian company and LLP: master data, directors, financials, filings and the original MCA documents. A small team builds it with the best AI tools available.
Use AI. We expect it. Claude, ChatGPT, Cursor, Copilot, anything you like. We are not testing whether you can work without AI. We are testing how well you work with it: how you prompt it, how you check it, and what you make with it.
There is one task. It takes about 3 hours. Send everything from the [Send your work](https://careers.filesure.in/project/send) tab by Saturday, 26 December at 11:59 pm India time.
The task: build a CIN checker
Every Indian company has a 21-character Corporate Identity Number (CIN), for example L17110MH1973PLC019786. Every LLP has an LLPIN, for example AAA-1234. Build a web page where someone pastes a list of CINs and LLPINs, one per line, and gets back what each one means:

* Valid or not (and if not, exactly what is wrong)
* Company or LLP
* Listed or unlisted
* State
* Year of incorporation
* Company type (public, private, one-person company, government company, …)

Research the CIN format yourself. Then put the page online on any free host (GitHub Pages, Vercel, Netlify, …).
Design counts as much as the code. Design it as if it were going live on filesure.in tomorrow, for CAs, lawyers and business owners. We will judge:

* How clear and pleasant it is to use, the first time, with no instructions
* Layout, typography, spacing and colour
* How it looks and works on a phone as well as on a laptop
* What it shows when the input is empty, wrong, or very long

What to send

1. Live link to the page. It must open for anyone, without signing in.
2. Code repository. A public GitHub link, with all your code pushed.
3. Your full AI chats. Every conversation you had with AI for this task, unedited. We read them to see how you prompt. For Claude.ai or ChatGPT, share links to the chats. For Claude Code, Cursor or another editor, export the chat history, put the files in your repository and link to that folder.
4. A video, 10 minutes or less, with your screen, face and voice. Show the page working, explain one design decision you are proud of, walk through the code, and show at least one place the AI got something wrong and how you caught it.

Without the AI chats and the video, the project is not reviewed.
The next round: live, with your AI tools
If we shortlist you, we meet for 30 minutes on a video call. You share your screen, and we ask you to change something in your own page, live, using whatever AI tools you like, while you talk us through it.
What we look at

* Does it work? We’ll paste in tricky numbers.
* Is it well designed? Would a first-time visitor understand it and enjoy it?
* How do you prompt? Clear asks, good context, steering the AI when it goes wrong, not just accepting its first answer.
* Do you understand what you built? Can you explain it simply? make this project according to the instruction

## Claude

I'll research the CIN and LLPIN formats first, then build the page, test it with tricky inputs on phone and laptop sizes, and hand you a ready-to-push repository.

filesure.in

The CIN checker is built and tested, but it isn't online yet. GitHub isn't signed in here, so you'll need to publish it. The project is in cin-checker.zip; unzip it and open index.html to try it.

All 18 rule tests pass. I also checked the layout at 14 screen widths, pasting on a phone-sized screen, and a list of over 10,000 lines.

What's left for you
Put it online. Create a public GitHub repository and upload everything inside the cin-checker folder. Then go to Settings → Pages → Deploy from a branch → main. Open the link in a private window to check it works without signing in.
Share this chat. Use its share link, unedited. They read it to see how you prompt, and so far it holds one prompt from you. Try the page and ask for the changes you want, here or in another tool, and share those chats too.
Record the video. The points below should help.
For the video
Design decision: the exact broken part of a number is marked in red, and one missing digit gives one message. Try L17110MH1973PLC01978.
Code order: codes.js (the code lists), checker.js (the rules), then app.js (the page).
Mistakes the AI made here, and how they were caught:
The table ran off the screen on tablets, which showed up in screenshots.
A filter left on from an old list hid part of a newly pasted one. An impossible "Show -99 more" in a test gave it away.
The first fix for that filter never got applied. A re-check showed the bug was still there.
Know these before the live call
"Valid" means correctly formed. The number alone can't prove a company exists, so each valid row links to its FileSure record.
"Valid, but odd" is a third result. For example, L…PTC… is a listed private company, which shouldn't exist.
Two facts are less certain. The letters for the new 2026 registrar codes (DC, MR, ME, UW, WR) come from one guide. Guides also disagree on what FLC means, and the page says so.

They'll ask you to change something live, so practise first. A good one is adding a state code in codes.js and a test for it.
