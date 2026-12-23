# EcoGhar – Har ghar, hara ghar

A free web app that finds the money leaks in your home (electricity, water, gas, waste) and tracks your savings every month.

* Try it with sample data: open `index.html?demo=1`
* First-use screen with sample answers: `index.html?demo=start`

## What's in it
* A welcome screen, then a short habit check. Every page of questions has a **Skip** button, and skipped questions can be finished later from Home.
* Phone layout with a floating tab bar; on a laptop a sidebar menu and two columns of cards.
* Light and dark mode (Settings → Appearance), animations that switch off if the phone is set to reduce motion.
* Installs to the home screen and works offline once opened (`sw.js`, `manifest.json`, `icon-192.png`, `icon-512.png`). This needs the https link from GitHub Pages; it does not work when you open the file straight from your computer.

**Demo only, not secure:** passwords are stored as a hash, but anyone who finds the link in the code could try usernames and passwords, and whoever owns the Sheet can read all the data. Tell testers to use a made-up password. Each sync takes 1 to 3 seconds.
