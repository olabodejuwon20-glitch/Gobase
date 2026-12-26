import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
const template=JSON.parse(fs.readFileSync("infrastructure/gobase-backups.json","utf8"));
test("Backup role trusts only the GoBase protected environment and cannot delete files",()=>{
 const role=template.Resources.BackupRole.Properties;
 const trusted=role.AssumeRolePolicyDocument.Statement[0].Condition.StringEquals;
 assert.equal(trusted["token.actions.githubusercontent.com:aud"],"sts.amazonaws.com");
 assert.equal(trusted["token.actions.githubusercontent.com:sub"],"repo:olabodejuwon20-glitch/Gobase:environment:production-backups");
 const statements=role.Policies[0].PolicyDocument.Statement;
 assert.ok(statements.every(s=>!s.Action.some(a=>a==="s3:*"||/Delete/.test(a))));
 assert.match(statements[0].Resource["Fn::Sub"],/gobase\/v1\/\*$/);
});
test("Backup storage is private, versioned, encrypted, retained and HTTPS-only",()=>{
 const resource=template.Resources.BackupBucket;
 assert.equal(resource.DeletionPolicy,"Retain");
 assert.equal(resource.UpdateReplacePolicy,"Retain");
 assert.ok(Object.values(resource.Properties.PublicAccessBlockConfiguration).every(v=>v===true));
 assert.equal(resource.Properties.VersioningConfiguration.Status,"Enabled");
 assert.equal(resource.Properties.BucketEncryption.ServerSideEncryptionConfiguration[0].ServerSideEncryptionByDefault.SSEAlgorithm,"AES256");
 const deny=template.Resources.BackupBucketPolicy.Properties.PolicyDocument.Statement[0];
 assert.equal(deny.Effect,"Deny");
 assert.equal(deny.Condition.Bool["aws:SecureTransport"],"false");
});
