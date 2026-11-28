// BidByVoice: check the code, build the image, push it to the public Docker Hub repository,
// deploy it to the test server and check it there.
//   Checkout → Notify start → Cleanup → Validate Code → Build & Push → Verify Public Image
//   → Deploy → Validation
// If Deploy or Validation fails, the server is rolled back to the version that ran before
// (post { failure }).
//
// Jenkins job: Pipeline from SCM, branch main, polls every minute like the other pipelines.
// Credentials: bidbyvoice-dockerhub-cred (Docker Hub user + access token, Read & Write)
//              bidbyvoice-ssh-key (SSH username with private key: user ubuntu on the test server)
//              aiagentlayer-teams-webhook-url (Teams channel webhook, secret text)
// Image:       docker.io/satyaamitha16/bidbyvoice:<BUILD_NUMBER> and :latest (public)
//              Anyone can run it:  docker run -p 3000:3000 satyaamitha16/bidbyvoice:latest
// Server:      AWS ap-south-1, reached by name (the DNS record follows the server's IP).
//              Everything for the server lives on the server, not in this repo:
//              ~/haproxy (HTTPS, set up once) and ~/bidbyvoice (docker-compose.yml and
//              deploy.sh / validate.sh / rollback.sh, which this pipeline runs over SSH).
//
// Teams: start, success and failure messages, titled "BidByVoice".
// A Teams problem (or a missing credential) never fails or blocks a build.

// Sends one Teams card. title and detail are fixed texts written below (no quotes in them).
def notifyTeams(String title, String detail) {
    def payload = """
    {
        "type": "message",
        "attachments": [
            {
                "contentType": "application/vnd.microsoft.card.adaptive",
                "content": {
                    "\$schema": "http://adaptivecards.io/schemas/adaptive-card.json",
                    "type": "AdaptiveCard",
                    "version": "1.4",
                    "body": [
                        {"type": "TextBlock", "text": "${title}", "weight": "Bolder", "size": "Medium", "wrap": true},
                        {"type": "TextBlock", "text": "${detail}", "wrap": true}
                    ],
                    "actions": [
                        {"type": "Action.OpenUrl", "title": "View Build Details", "url": "${env.BUILD_URL}"}
                    ]
                }
            }
        ]
    }
    """
    try {
        writeFile file: 'teams-message.json', text: payload
        withCredentials([string(credentialsId: 'aiagentlayer-teams-webhook-url', variable: 'TEAMS_WEBHOOK')]) {
            sh 'curl -s -m 20 -H "Content-Type: application/json" -d @teams-message.json "$TEAMS_WEBHOOK" > /dev/null || true'
        }
    } catch (err) {
        echo "Teams message not sent (${err.getMessage()}). The build carries on."
    }
}

def commitText() {
    return env.GIT_COMMIT ? env.GIT_COMMIT.take(7) : 'unknown'
}

pipeline {
    agent any

    environment {
        IMAGE = "satyaamitha16/bidbyvoice"
        IMAGE_TAG = "${BUILD_NUMBER}"
        // Result: docker.io/satyaamitha16/bidbyvoice:<BUILD_NUMBER> and :latest

        // Test server (AWS ap-south-1, no fixed IP: if the IP changes, update the Wix A record only).
        SERVER = "bidbyvoice.ainexlayer.com"
        SERVER_USER = "ubuntu"
        DEPLOY_PATH = "/home/ubuntu/bidbyvoice"
        PUBLIC_URL = "https://bidbyvoice.ainexlayer.com"
        SSH_OPTS = "-o StrictHostKeyChecking=accept-new -o ConnectTimeout=20"
    }

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Notify Deployment Start') {
            steps {
                script {
                    notifyTeams("🚀 BidByVoice: deployment started for Build #${BUILD_NUMBER}",
                                "Branch main, commit ${commitText()}. Target: ${PUBLIC_URL}")
                }
            }
        }

        stage('Cleanup Before Build') {
            steps {
                sh '''
                    set +e
                    echo "Cleaning Jenkins Docker host..."
                    docker container prune -f || true
                    docker network prune -f || true
                    docker image prune -a -f || true
                    # Other jobs' BuildKit builders are never stopped or pruned here.

                    free -h
                    df -h
                    docker system df
                '''
            }
        }

        stage('Validate Code') {
            steps {
                sh '''
                    set -e
                    echo "Lint, typecheck and tests (Node 24, in Docker)"
                    git archive --format=tar HEAD \
                      | docker run -i --rm -e CI=true -e COREPACK_ENABLE_DOWNLOAD_PROMPT=0 node:24-alpine sh -c '
                          set -e
                          mkdir -p /w && tar -x -C /w && cd /w
                          corepack enable
                          pnpm install --frozen-lockfile
                          pnpm lint
                          pnpm typecheck
                          pnpm test
                        '
                '''
            }
        }

        stage('Build & Push Image') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'bidbyvoice-dockerhub-cred',
                    usernameVariable: 'DOCKERHUB_USER',
                    passwordVariable: 'DOCKERHUB_TOKEN'
                )]) {
                    sh '''
                        set -e
                        export DOCKER_BUILDKIT=1
                        GIT_SHA=$(git rev-parse --short HEAD)
                        echo "Building $IMAGE:$IMAGE_TAG from commit $GIT_SHA"

                        docker build --pull \
                          --label org.opencontainers.image.revision="$GIT_SHA" \
                          --label org.opencontainers.image.source="https://github.com/revanth-ainl/BidByVoice" \
                          --label org.opencontainers.image.title="BidByVoice" \
                          -t "$IMAGE:$IMAGE_TAG" \
                          -t "$IMAGE:latest" \
                          .

                        # This job's own Docker Hub login: kept outside the workspace (never in the build
                        # context) and away from the host's shared ~/.docker (other jobs are untouched).
                        PUSH_CONFIG="$WORKSPACE@tmp/dockerhub-config"
                        rm -rf "$PUSH_CONFIG" && mkdir -p "$PUSH_CONFIG"
                        echo "$DOCKERHUB_TOKEN" | docker --config "$PUSH_CONFIG" login -u "$DOCKERHUB_USER" --password-stdin
                        docker --config "$PUSH_CONFIG" push "$IMAGE:$IMAGE_TAG"
                        docker --config "$PUSH_CONFIG" push "$IMAGE:latest"
                        docker --config "$PUSH_CONFIG" logout || true
                        rm -rf "$PUSH_CONFIG"
                    '''
                }
            }
        }

        stage('Verify Public Image') {
            steps {
                sh '''
                    set -e
                    # Pull with no login at all, the way anyone outside will: proves the image is public.
                    ANON_CONFIG=$(mktemp -d)
                    docker image rm "$IMAGE:$IMAGE_TAG" "$IMAGE:latest" > /dev/null 2>&1 || true
                    docker --config "$ANON_CONFIG" pull "$IMAGE:$IMAGE_TAG" > /dev/null
                    docker --config "$ANON_CONFIG" pull "$IMAGE:latest" > /dev/null
                    rm -rf "$ANON_CONFIG"
                    echo "Public image OK: $IMAGE:$IMAGE_TAG and $IMAGE:latest"
                '''
            }
        }

        stage('Deploy') {
            steps {
                script { env.DEPLOY_STARTED = 'true' }
                sshagent(credentials: ['bidbyvoice-ssh-key']) {
                    sh '''
                        set -e
                        echo "Deploying $IMAGE:$IMAGE_TAG (public image: no registry login on the server)..."
                        ssh $SSH_OPTS "$SERVER_USER@$SERVER" "bash '$DEPLOY_PATH/deploy.sh' '$IMAGE_TAG'"
                    '''
                }
            }
        }

        stage('Validation') {
            steps {
                sshagent(credentials: ['bidbyvoice-ssh-key']) {
                    sh '''
                        set -e
                        ssh $SSH_OPTS "$SERVER_USER@$SERVER" "bash '$DEPLOY_PATH/validate.sh' '$IMAGE_TAG'"

                        echo "Checking the public address $PUBLIC_URL ..."
                        for i in $(seq 1 12); do
                            if curl -fsS --max-time 10 "$PUBLIC_URL/" | grep -q "BidByVoice"; then
                                echo "Public HTTPS OK"
                                exit 0
                            fi
                            sleep 5
                        done
                        echo "Public check failed: $PUBLIC_URL"
                        exit 1
                    '''
                }
            }
        }
    }

    post {
        success {
            echo "Deployed BidByVoice ${IMAGE_TAG}: ${PUBLIC_URL}"
            script {
                notifyTeams("✅ BidByVoice: deployment successful for Build #${BUILD_NUMBER}",
                            "Version ${IMAGE_TAG} (commit ${commitText()}) is live at ${PUBLIC_URL}. Public image: docker run -p 3000:3000 ${IMAGE}:latest")
            }
        }
        failure {
            script {
                def outcome
                if (env.DEPLOY_STARTED == 'true') {
                    echo "Deploy or validation failed: rolling the server back"
                    def rollback = 1
                    sshagent(credentials: ['bidbyvoice-ssh-key']) {
                        rollback = sh(returnStatus: true, script: '''
                            ssh $SSH_OPTS "$SERVER_USER@$SERVER" "bash '$DEPLOY_PATH/rollback.sh' '$IMAGE_TAG'"
                        ''')
                    }
                    if (rollback == 0) {
                        outcome = "Deploy or validation failed. The server was rolled back to the previous version."
                    } else {
                        echo "Rollback failed or nothing to roll back to: check the server by hand"
                        outcome = "Deploy or validation failed, and there was no earlier version to roll back to (or the rollback failed): check the server by hand."
                    }
                } else {
                    echo "Failed before Deploy: the server was not changed."
                    outcome = "Failed before Deploy. The server was not changed."
                }
                notifyTeams("❌ BidByVoice: deployment failed for Build #${BUILD_NUMBER}",
                            "${outcome} Commit ${commitText()}. Open the build for the log.")
            }
        }
        always {
            sh 'rm -rf "$WORKSPACE@tmp/dockerhub-config" teams-message.json || true'
        }
    }
}
