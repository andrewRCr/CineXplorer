import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

type Account = { username: string; password: string };
type Action = "create" | "remove" | "start session";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** the session cookie Google or GitHub sign-in would leave the account with */
export function startSession(account: Account): string {
    const key = /^session=(\w+)$/m.exec(
        listOrderAccount("start session", account),
    )?.[1];
    if (!key) throw new Error("No session was started");
    return key;
}

export function listOrderAccount(action: Action, account: Account): string {
    return execFileSync(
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
from django.test import Client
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
    elif data["action"] == "start session":
        client = Client()
        client.force_login(User.objects.get(username=username))
        print("session=" + client.cookies[settings.SESSION_COOKIE_NAME].value)
    else:
        user = User.objects.filter(username=username, email=email).first()
        if user is not None and user.check_password(data["password"]):
            user.delete()
        assert not User.objects.filter(username=username).exists(), "Fixture account was not removed"
`,
        ],
        {
            cwd: root,
            encoding: "utf8",
            input: JSON.stringify({ ...account, action }),
            stdio: ["pipe", "pipe", "pipe"],
            timeout: 30000,
        },
    );
}
