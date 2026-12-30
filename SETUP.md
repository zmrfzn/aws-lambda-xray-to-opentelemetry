# Deploy and compare the Lambda functions

Use Bash, Git, Node.js 22, npm, AWS CLI v2 and a current AWS SAM CLI. Use a sandbox account with permissions for CloudFormation, Lambda, IAM role creation and passing, CloudWatch Logs, S3 and reading X-Ray traces. AWS charges may apply.

## Get the sample

```bash
git clone https://github.com/zmrfzn/aws-lambda-xray-to-opentelemetry.git
cd aws-lambda-xray-to-opentelemetry
```

If you downloaded the ZIP, extract it and open the folder containing `template.yaml`. Run the remaining commands in the same shell.

```bash
npm ci --prefix before --ignore-scripts
npm ci --prefix after --ignore-scripts
node --test test.js
```

Expect four passing tests. Resolve any failures before deploying.

## Choose the account and region

Replace the profile and region. Use a new stack name so you do not update an unrelated stack.

```bash
export AWS_PROFILE=your-profile
export AWS_REGION=us-east-1
export AWS_DEFAULT_REGION="$AWS_REGION"
export STACK_NAME=lambda-xray-otel-demo
```

For IAM Identity Center profiles, sign in first.

```bash
aws sso login --profile "$AWS_PROFILE"
```

Confirm the account and role before continuing.

```bash
aws sts get-caller-identity --profile "$AWS_PROFILE"
```

## Select the ADOT layer

Open the [ADOT Lambda layer table](https://aws-otel.github.io/docs/getting-started/lambda/#adot-lambda-layer-arns). Select JavaScript and copy the full versioned `AWSOpenTelemetryDistroJs` ARN for the deployment region. Replace the placeholder below. If the lookup fails, check the region, layer permissions and version before deploying.

```bash
export ADOT_LAYER_ARN='PASTE_REGIONAL_LAYER_ARN_HERE'
aws lambda get-layer-version-by-arn \
  --arn "$ADOT_LAYER_ARN" --region "$AWS_REGION" \
  --profile "$AWS_PROFILE" --query LayerVersionArn
```

## Build and deploy

```bash
sam validate --lint
sam build
sam deploy \
  --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" \
  --profile "$AWS_PROFILE" \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --confirm-changeset \
  --parameter-overrides "AdotLayerArn=$ADOT_LAYER_ARN"
```

If your local Node version differs, use `sam build --use-container` with Docker in place of `sam build`. Review the change set before confirming. Expect two functions, execution roles, two log groups and a private S3 bucket. SAM may also create a shared deployment bucket. Keep the sample bucket empty.

## Invoke both functions

```bash
invoke_sample() {
  sam remote invoke "$1" --stack-name "$STACK_NAME" \
    --region "$AWS_REGION" --profile "$AWS_PROFILE" \
    --event-file "$2.json"
}

invoke_sample Before success
invoke_sample Before error
invoke_sample After success
invoke_sample After error
```

Success should return `{"ok":true}`. Both error events deliberately look up a missing object. Check for an S3 error instead of a startup or permissions failure.

If sampling leaves gaps, the following optional loop makes 20 more requests. Run it in the same shell.

```bash
for i in {1..5}; do
  for fn in Before After; do
    for event in success error; do
      invoke_sample "$fn" "$event"
      sleep 3
    done
  done
done
```

## Compare traces

In CloudWatch, open X-Ray traces in the deployment region. Select the test time window and try these filters separately.

```text
annotation.scenario = "missing"
```

```text
annotation.scenario = "available"
```

Compare both function names, parent chains, S3 operations and errors. Check for duplicate calls. If a filter misses, inspect the raw trace for metadata versus indexed annotations. Record the layer version and account tracing settings.

For a temporary sampling diagnostic, add this line inside the After handler after getting span, rebuild and redeploy only in the test account.

    console.info({ runtime: process.env._X_AMZN_TRACE_ID, context: span?.spanContext(), recording: span?.isRecording() });

Compare Root (remove the 1- prefix and separator) with traceId. Check the low bit of traceFlags against Sampled=1 or 0. Verify the parent chain in the sampled trace. For Sampled=0 check no independent sampled trace starts. An absent span alone is inconclusive. If only one decision occurs, mark the other unverified. Remove the diagnostic afterward. Redact identifiers from screenshots.

## Clean up

Recheck the account and stack name, then review the deletion prompts.

```bash
aws sts get-caller-identity --profile "$AWS_PROFILE"
sam delete --stack-name "$STACK_NAME" \
  --region "$AWS_REGION" --profile "$AWS_PROFILE"
```

Confirm stack deletion and check for leftover deployment artifacts. Leave shared SAM buckets intact.
