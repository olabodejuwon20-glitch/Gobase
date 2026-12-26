"""Generate the CloudFormation template without account credentials."""
import json,pathlib
sub=lambda x:{"Fn::Sub":x}
ref=lambda x:{"Ref":x}
att=lambda name,key:{"Fn::GetAtt":[name,key]}
condition="CreateGitHubProvider"
template={
 "AWSTemplateFormatVersion":"2010-09-09",
 "Description":"GoBase private encrypted backup storage and GitHub Actions role",
 "Parameters":{"ExistingGitHubProviderArn":{"Type":"String","Default":"","Description":"Existing IAM OIDC provider ARN for token.actions.githubusercontent.com, if already registered"}},
 "Conditions":{condition:{"Fn::Equals":[ref("ExistingGitHubProviderArn"),""]}},
 "Resources":{
  "BackupBucket":{"Type":"AWS::S3::Bucket","DeletionPolicy":"Retain","UpdateReplacePolicy":"Retain","Properties":{
   "PublicAccessBlockConfiguration":{k:True for k in ["BlockPublicAcls","BlockPublicPolicy","IgnorePublicAcls","RestrictPublicBuckets"]},
   "OwnershipControls":{"Rules":[{"ObjectOwnership":"BucketOwnerEnforced"}]},
   "BucketEncryption":{"ServerSideEncryptionConfiguration":[{"ServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]},
   "VersioningConfiguration":{"Status":"Enabled"}
  }},
  "BackupBucketPolicy":{"Type":"AWS::S3::BucketPolicy","Properties":{"Bucket":ref("BackupBucket"),"PolicyDocument":{"Version":"2012-10-17","Statement":[{"Effect":"Deny","Principal":"*","Action":"s3:*","Resource":[att("BackupBucket","Arn"),sub("${BackupBucket.Arn}/*")],"Condition":{"Bool":{"aws:SecureTransport":"false"}}}]}}},
  "GitHubProvider":{"Type":"AWS::IAM::OIDCProvider","Condition":condition,"DeletionPolicy":"Retain","UpdateReplacePolicy":"Retain","Properties":{"Url":"https://token.actions.githubusercontent.com","ClientIdList":["sts.amazonaws.com"]}},
  "BackupRole":{"Type":"AWS::IAM::Role","Properties":{
   "MaxSessionDuration":3600,
   "AssumeRolePolicyDocument":{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"sts:AssumeRoleWithWebIdentity","Principal":{"Federated":{"Fn::If":[condition,ref("GitHubProvider"),ref("ExistingGitHubProviderArn")]}},"Condition":{"StringEquals":{"token.actions.githubusercontent.com:aud":"sts.amazonaws.com","token.actions.githubusercontent.com:sub":"repo:olabodejuwon20-glitch/Gobase:environment:production-backups"}}}]},
   "Policies":[{"PolicyName":"GoBaseBackupPrefix","PolicyDocument":{"Version":"2012-10-17","Statement":[
    {"Effect":"Allow","Action":["s3:GetObject","s3:PutObject"],"Resource":sub("${BackupBucket.Arn}/gobase/v1/*")},
    {"Effect":"Allow","Action":["s3:ListBucket"],"Resource":att("BackupBucket","Arn"),"Condition":{"StringLike":{"s3:prefix":["gobase/v1","gobase/v1/*"]}}},
    {"Effect":"Allow","Action":["s3:GetBucketLocation"],"Resource":att("BackupBucket","Arn")}
   ]}}]
  }}
 },
 "Outputs":{"BackupBucket":{"Value":ref("BackupBucket")},"BackupRoleArn":{"Value":att("BackupRole","Arn")},"BackupRegion":{"Value":ref("AWS::Region")}}
}
pathlib.Path(__file__).with_name("gobase-backups.json").write_text(json.dumps(template,indent=2)+"\n")
