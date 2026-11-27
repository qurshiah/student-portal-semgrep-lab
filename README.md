# Student Portal Secure App

This repository contains the secured reference version of the student portal application.

## Features
- Login (CAPTCHA, email OTP, account lockout)
- Assignment submission (file type/size checks, anti-virus scan)
- Messaging (role check, safe output)
- Profile update (input validation, email confirmation)

## Stack
- Node.js (built-in http server)
- HTML, CSS, JavaScript

## Run locally
node server.js   then open http://localhost:3000

## Security Testing
This repository is configured to run Semgrep automatically using GitHub Actions.
