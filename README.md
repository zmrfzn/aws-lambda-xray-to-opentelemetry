# AWS Lambda tracing from X-Ray SDK to OpenTelemetry

Can you still find a failed S3 call with the same X-Ray filter after migrating? Run the same two events against two Node.js Lambda functions and compare the traces.

**[Deploy, test and clean up](SETUP.md)** · [Download ZIP](https://github.com/zmrfzn/aws-lambda-xray-to-opentelemetry/archive/refs/heads/main.zip)

| Function | Instrumentation | Where the scenario is recorded |
| --- | --- | --- |
| [Before](before/index.js) | X-Ray SDK wraps the S3 client | Annotation on a custom subsegment |
| [After](after/index.js) | AWS Distro for OpenTelemetry (ADOT) Lambda layer instruments the client | Active span attribute marked for indexing with `aws.xray.annotations` |

Both functions use active tracing and the same private, empty bucket. The [SAM template](template.yaml) disables Application Signals and OpenTelemetry log and metric exporters. Lambda still writes its normal execution logs.

| Event | S3 request | Expected result |
| --- | --- | --- |
| [success.json](success.json) | HeadBucket | `{"ok":true}` |
| [error.json](error.json) | HeadObject for `missing.txt` | Intentional function error |

## Run locally

Use Node.js 22 and npm from the project root.

```bash
npm ci --prefix before --ignore-scripts
npm ci --prefix after --ignore-scripts
node --test test.js
```

The four tests mock S3 and tracing APIs. Verify the actual layer, sampling and search results in your AWS account before migrating a workload.

## References

[Original Lambda wrapper](https://github.com/zmrfzn/lambda-opentelemetry) · [AWS Node.js migration guide and S3 client example](https://docs.aws.amazon.com/xray/latest/devguide/migrate-xray-to-opentelemetry-nodejs.html) · [ADOT Lambda layers](https://aws-otel.github.io/docs/getting-started/lambda/)
