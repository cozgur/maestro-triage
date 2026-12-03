// Test data for the Settings demo suite (android).
// RUN is the session number (1-8) the demo job passes with -e RUN=<n>; it
// decides each result by design (see ci/flows/demo/README.md).
const run = Number(RUN);
const release = run >= 5 ? '2.4.0' : '2.3.0';

output.homeTitle = 'Search settings';
output.networkEntry = release === '2.4.0' ? 'Internet & SIMs' : 'Network & internet';
output.pairEntry = [2, 7].includes(run) ? 'Pair new device' : 'Connected devices';
output.displayEntry = [1, 2, 8].includes(run) ? 'Dark theme' : 'Notifications';
output.searchEntry = [4, 6].includes(run) ? 'Recent searches' : 'Search settings';
output.accountEntry = 'Apps';
output.attemptsNeeded = [3, 5, 6].includes(run) ? 2 : 1;
output.permissionsEntry = 'Notifications';
