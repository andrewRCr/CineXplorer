import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

type Account = { username: string; password: string };
type Action = "create" | "remove";

const root = fileURLToPath(new URL("../../", import.meta.url));

export function listOrderAccount(action: Action, account: Account): void {
    execFileSync(
        "docker",
        [
            "compose",
            ...(process.env.COMPOSE_FILE
                ? []
                : ["-f", "infrastructure/docker-compose.yml"]),
            "exec",
            "-T",
            "backend",
            "nice",
            "-n",
            "15",
            "python",
            "manage.py",
            "shell",
            "-c",
            `
import json, sys
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from allauth.account.models import EmailAddress

assert settings.ENVIRONMENT == "development", "Browser fixtures require development settings"
data = json.load(sys.stdin)
User = get_user_model()
username = data["username"]
email = username + "@example.com"
with transaction.atomic():
    if data["action"] == "create":
        user = User.objects.create_user(username=username, email=email, password=data["password"])
        EmailAddress.objects.create(user=user, email=email, verified=True, primary=True)
    else:
        user = User.objects.filter(username=username, email=email).first()
        if user is not None and user.check_password(data["password"]):
            user.delete()
        assert not User.objects.filter(username=username).exists(), "Fixture account was not removed"
`,
        ],
        {
            cwd: root,
            input: JSON.stringify({ ...account, action }),
            stdio: ["pipe", "pipe", "pipe"],
            timeout: 30000,
        },
    );
}

if (import.meta.main) {
    const action = process.argv[2];
    const { E2E_USERNAME: username, E2E_PASSWORD: password } = process.env;
    if ((action !== "create" && action !== "remove") || !username || !password)
        throw new Error(
            "Set E2E_USERNAME and E2E_PASSWORD and pass create or remove",
        );
    listOrderAccount(action, { username, password });
}
