# Decision log — Dev3 sign-in experience

> **Please review and rewrite this in your own natural wording before submitting.** Keep it to one page and remove anything that does not accurately reflect your own decisions or work.

## Flows

I focused on the journeys a person needs to access an account: registering, setting up an authenticator app, signing in with a password and a second factor, staying signed in after refreshing the page, and signing out. I also included recovery codes and a forgotten-password/reset flow so a user has options if they cannot use their usual sign-in method. I would next improve account recovery and session management, add automated tests, and review the security controls for a real deployment.

## Decisions

I used React for the interface, Node.js with Express for the API, and SQLite for storing account and session records. I used bcryptjs to hash passwords, otplib to verify time-based authenticator codes, and qrcode to display the setup QR code. I chose authenticator-app TOTP rather than SMS because it provides a second factor without needing a phone-number/SMS service. I encrypt the TOTP secret with AES-256-GCM because the server needs to retrieve it to verify later codes. I use random session tokens in HttpOnly cookies and store only their SHA-256 hashes in the database so the user can remain signed in without exposing the raw token to normal browser JavaScript.

I used Zod for input validation and rate limiting on sensitive routes. Password-reset links are printed to the server terminal for this exercise rather than sent through a real email service.

## Pushback and learning

I did not want to accept generated code without checking how it behaved. When the authenticator setup returned an incorrect-code message, I tested the flow and continued troubleshooting rather than assuming the code was correct. I also preferred receiving complete corrected files instead of isolated snippets because I wanted to avoid introducing mistakes while copying changes. I tested the app's registration/sign-in, logout and session-persistence flows during development. I learned that the frontend only controls what the user sees; the backend must make the actual authentication decision and check the session on protected requests.

## What I would improve next

I would add automated tests for success and failure cases, improve accessibility and feedback, review CSRF protections, add session/device management and make the password-reset process suitable for a real deployment. I would also test expiry, recovery-code reuse and rate-limit behaviour systematically. This is a practice project and I would not present it as production-ready.
