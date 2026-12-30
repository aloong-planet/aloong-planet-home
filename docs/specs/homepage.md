# Homepage

> Related: [blog](blog.md) · [homepage dog](homepage-dog.md) · [Apps and Agents menus](nav-menus.md) · [visitor total](visitor-counter.md) · [site languages](site-languages.md) · [site appearance](site-appearance.md)

## Problem Statement
A visitor who opens Aloong's site needs to see at once who Aloong is, what Aloong has written lately, and which apps, skills and plugins Aloong has made, without going to another page.

## Solution
The homepage opens with the latest AI Daily, then introduces Aloong with a portrait and a golden retriever beside recent posts. Apps, skills and plugins follow.

## Functional Requirements

### homepage::REQ-001 Opening

The homepage starts, directly below the top navigation, with the section of [ai-daily::US-001](ai-daily.md). After it come the portrait group and the posts of [blog::US-001](blog.md), then Apps. The portrait group is the seated blue-shirt portrait of Aloong together with the golden retriever, the greeting "Hi, I'm Aloong." beneath them, and the visitor line of [visitor-counter::REQ-001/AC-02](visitor-counter.md) beneath the greeting.

- homepage::REQ-001/AC-01: On a window wider than 700px, the portrait group stands on the right with the posts to its left, both starting at the same height.
- homepage::REQ-001/AC-02: On a window 700px wide or narrower, the portrait group is centered in the window and the posts follow it.

### homepage::REQ-002 Side space

- homepage::REQ-002/AC-01: AI Daily, the posts with the portrait group, Apps, Agents and the footer share one left and one right edge, with equal empty space at both sides of the window.
- homepage::REQ-002/AC-02: On a window wider than 700px that space grows with the window from 32px, reaching 96px at 1280px. The content is at most 1200px wide, and a wider window adds only side space. On a window 700px wide or narrower the space is 20px.
- homepage::REQ-002/AC-03: The top navigation's first and last items stand on the same two edges. From 701px to 970px they may stand closer to the window's sides, where the navigation needs the room.
