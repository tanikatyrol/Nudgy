# Nudgy — Monthly Salary & Payment Reminder App

A modern personal fintech web application built with React and Vite to track expected monthly salary arrivals, recurring commitments (monthly, weekly, yearly), upcoming due dates, active reminders, calendar cashflow, and monthly savings estimates in MYR (RM).

## Features

- **Dashboard & Payday Countdown**: Real-time countdown (`"Your next salary arrives in X days!"`), expected salary date & amount, total bills before next payday, remaining balance, upcoming payments, and Paid vs. Unpaid status ring.
- **Salary Management**: Configure monthly salary amount, payday date (1st–31st with automatic 28/29/30/31-day month clamping), currency (default MYR / RM), upcoming 6-month payday schedule, and previous salary payment history.
- **Recurring Payment Management**: Add, edit, and delete recurring payments with name, amount, due date, category, frequency (`monthly`, `weekly`, `yearly`), optional notes, Paid/Unpaid status, search/filtering, and automatic next-month schedule projection.
- **Reminders & Notifications**: Milestone reminders 3 days before, 1 day before, on the actual due date, on expected payday, and clear overdue alerts—with one-click **Mark as Paid** and optional Web Notification support.
- **Interactive Monthly Calendar**: Color-coded calendar displaying salary dates, paid bills, unpaid bills, due-soon alerts, and overdue bills, plus a day inspector panel.
- **Financial Summary & Charts**: Visualizes where your salary goes with an interactive category donut chart, category bar breakdown, income allocation bar, and interactive monthly savings target planner.
- **Light & Dark Mode + Mobile Responsive**: Persistent local storage for all data and theme preferences across sessions.

## Getting Started

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
```
