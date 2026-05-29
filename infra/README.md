# Optional AWS Notes

Local Docker is the primary deployment path for this hackathon rebuild. No AWS infrastructure is required for the demo.

AWS Bedrock is forbidden for this project.

If AWS resources are added later, every resource must be tagged:

```yaml
Owner: aman.mittal984@gmail.com
```

Suggested future resources, only after the local demo is stable:

- S3 for rendered media storage
- DynamoDB for jobs and metadata
- API Gateway plus Lambda or ECS for compute

Do not hardcode secrets in infrastructure code. Use managed secret stores or runtime environment configuration.
