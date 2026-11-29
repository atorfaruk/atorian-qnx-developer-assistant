const test = require('node:test');
const assert = require('node:assert/strict');

const {
  inspectProject,
  detectFunctions
} = require('../project-inspector.cjs');

test('does not classify MsgReply API calls as function declarations', () => {
  const source = `
int process_message(int rcvid)
{
    return MsgReply(rcvid, 0, NULL, 0);
}
`;

  const functions = detectFunctions(source, 'device_manager.c');

  assert.equal(functions.length, 1);
  assert.equal(functions[0].name, 'process_message');
});

test('detects actual QNX API calls but ignores API names inside strings', () => {
  const result = inspectProject([
    {
      path: 'main.c',
      content: `
#include <stdio.h>
#include <sys/neutrino.h>

int main(void)
{
    int channel_id = ChannelCreate(0);
    perror("ChannelCreate failed");
    return ChannelDestroy(channel_id);
}
`
    }
  ]);

  const channelCreateFindings = result.findings.filter(
    finding => finding.message.includes('Potential QNX API reference found: ChannelCreate')
  );

  assert.equal(channelCreateFindings.length, 1);
  assert.ok(result.qnxAnalysis.detectedApis.includes('ChannelCreate'));
  assert.ok(result.qnxAnalysis.detectedApis.includes('ChannelDestroy'));
});
