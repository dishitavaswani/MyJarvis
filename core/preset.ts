import type {Blueprint} from './plans'

export const tracker:Blueprint={
  goal:'Build a local job application tracker',
  scope:'Save jobs, change application status, complete and reschedule reminders.',
  exclusions:'No external accounts, scraping or applications submitted.',
  architecture:'Jarvis tracker preset · trusted local HTTP server and SQLite',
  design:'Show today and overdue reminders above all jobs. Use a dark teal accent.',
  milestones:'Assemble the tracker, verify in Chrome, review the preview and apply.',
  checks:'Restart and verify both jobs and dates. Advance the day to check reminders.',
  summary:'Use the built-in tracker and OpenCode accent styling. Keep personal data separate from browser tests.',
  questions:'None'
}
