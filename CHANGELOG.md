# Changelog — CM Tactic Ranks

## 1.5
- **Fix:** Shift+click after a filter or a sort marked rows counted from the old list. It now starts from the list you see.

## 1.4
- **Toolbar redesigned**: two tidy rows (filters, then Find / Reset / count), so nothing disappears when the window is narrow.
- **Columns**: drag a column title to move it; **View > Columns...** chooses which columns show (Tactic is always on). Order and choice are remembered; Reset Columns restores the default.
- The group is now called **Spectral** (not "TS Spectral"). The About text no longer explains Stacked.

## 1.3
- **Final data of the Tactic Benchmark League** (2026 is its last year, no new tactics will come): 5,065 tactics, all stats refreshed from the final repository. Two tactics were missing and are now in: 3-6-1_Miro and 4-4-1-1_Miro.
- New **Stacked** column and **Stacked** filter (two or more players in the same position cell, so the overview shows fewer than 11). All 172 tactics that average 70 points or more are stacked.
- Everything starts each word with a capital letter (filters, options, buttons). **Copy Ticked To Folder** now sits next to **Copy .tct To Folder**, with Open Folder and Folder… in the same group. New **Tick All Shown** button for bulk selection.
- About: final-update text and thanks to Spectral and all creators.

## 1.2
- **Windows 7 / 8 / 8.1 builds** (Electron 22, the last version that runs there): `... Win7 x64.exe` and `... Win7 x32.exe` next to the normal ones. Same program and version; build them with `npm run dist:win7`.
- **One look for all the tools.** The same About window everywhere (name, version, short description, free and open source note with a link to the repository, and `© 2026 Executor21` last). Every label, button and heading starts each word with a capital letter, menus included.
- Rounded version number (1.2).

## 1.1.1
- Οι ερωτήσεις «υπάρχει ήδη διαφορετικό αρχείο, να αντικατασταθεί;» (μία τακτική ή πολλές μαζί) βγαίνουν πλέον στο δικό του παράθυρο του προγράμματος, με την ίδια εμφάνιση και το ίδιο θέμα (Dark / Light), και όχι σε παράθυρο μηνύματος των Windows. Μόνο η επιλογή φακέλου μένει το παράθυρο των Windows.

## 1.1.0
- Κουτάκια για επιλογή πολλών τακτικών (και Ctrl+κλικ, Shift+κλικ, Space). **Copy ticked to folder** = όλες μαζί στον φάκελο, με μία ερώτηση για όσα αρχεία υπάρχουν ήδη με άλλο περιεχόμενο (αντικατάσταση / παράλειψη).
- **Compare**: 2 έως 5 τακτικές δίπλα δίπλα (γήπεδο + στατιστικά, με πράσινο η καλύτερη τιμή). Esc για κλείσιμο.
- Show: Top 25 / Top 25 scoring (περισσότερα γκολ) / Top 25 defence (λιγότερα γκολ παθητικό), πάνω σε ό,τι έχουν αφήσει τα υπόλοιπα φίλτρα.
- Wingers με κυκλάκια All / WW / NWW. Χ στο Find (και Esc), κουμπί **Reset** για όλα τα φίλτρα.
- Θέμα Dark / Light (κουμπιά πάνω δεξιά ή μενού View), θυμάται την επιλογή. Default: Dark, όπως το CM Database Tool.

## 1.0.0
- First version: browser of the Tactic Benchmark League rankings (5,063 tactics) with the game's pitch drawing of each tactic, and copy of the chosen .tct file to a folder.
