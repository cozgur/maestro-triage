// Test data for the Settings demo suite (ios).
// RUN is the session number (1-8) the demo job passes with -e RUN=<n>; it
// decides each result by design (see ci/flows/demo/README.md).
const run = Number(RUN);
const release = run >= 5 ? '2.4.0' : '2.3.0';

output.homeTitle = 'General';
output.networkEntry = release === '2.4.0' ? 'Privacy and Security' : 'Privacy & Security';
output.pairEntry = [3, 6].includes(run) ? 'Pair Apple Watch' : 'Action Button';
output.displayEntry = [1, 2, 8].includes(run) ? 'Display & Brightness' : 'Home Screen & App Library';
output.searchEntry = [2, 7].includes(run) ? 'Siri Suggestions' : 'Camera';
output.accountEntry = 'Apple Account';
output.attemptsNeeded = [3, 5, 6].includes(run) ? 2 : 1;
output.permissionsEntry = 'Screen Time';
