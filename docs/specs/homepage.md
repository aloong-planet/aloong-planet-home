# Homepage

> Related: [blog](blog.md) · [homepage dog](homepage-dog.md) · [Apps and Agents menus](nav-menus.md) · [visitor total](visitor-counter.md) · [site languages](site-languages.md) · [site appearance](site-appearance.md)

## Problem Statement
A visitor who opens Aloong's site needs to see at once who Aloong is, what Aloong has written lately, and which apps, skills and plugins Aloong has made, without going to another page.

## Solution
The homepage opens with Aloong's portrait and a golden retriever, with an introduction beneath them and the newest posts beside them. AI Daily and the apps follow, then the skills and plugins.

## Functional Requirements

### homepage::REQ-001 First screen

The first screen of the homepage holds the seated blue-shirt portrait of Aloong together with the golden retriever, an introduction, and the visitor line of [visitor-counter::REQ-001/AC-02](visitor-counter.md).

- homepage::REQ-001/AC-01: On a window wider than 700px, the portrait and the dog stand together on the right of the first screen, with the introduction and the visitor line beneath them.
- homepage::REQ-001/AC-02: On a window 700px wide or narrower, the portrait and the dog stand together, centered in the window, with the introduction and the visitor line beneath them. AI Daily follows, then [blog::US-001/AC-07](blog.md), then Apps.
- homepage::REQ-001/AC-03: Above 700px, [ai-daily::US-001](ai-daily.md) sits between the first screen and Apps.
