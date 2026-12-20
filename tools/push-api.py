#!/usr/bin/env python3
"""通过 GitHub REST API 推送（沙箱内 github.com 不可达，只能走 api.github.com）。"""
import base64
import json
import os
import subprocess
import sys
import urllib.request

TOKEN = open('/tmp/gh_token').read().strip()
REPO = 'invite-code-station'
OWNER = 'Jimeng5Xingchen'
API = 'https://api.github.com'
ROOT = '/workspace'


def api(method, path, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(
        API + path,
        data=data,
        method=method,
        headers={
            'Authorization': 'Bearer ' + TOKEN,
            'Accept': 'application/vnd.github+json',
            'Content-Type': 'application/json',
            'User-Agent': 'mcode-publisher',
        },
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read().decode()
    return json.loads(raw) if raw else None


def local_tree():
    out = subprocess.check_output(
        ['git', '-C', ROOT, '-c', 'core.quotePath=false', 'ls-tree', '-r', 'HEAD'],
        text=True)
    entries = {}
    for line in out.strip().splitlines():
        meta, path = line.split('\t', 1)
        mode, typ, sha = meta.split()
        entries[path] = (mode, sha)
    return entries


def main():
    ref = api('GET', '/repos/%s/%s/git/ref/heads/main' % (OWNER, REPO))
    head_sha = ref['object']['sha']
    print('remote head:', head_sha)
    commit = api('GET', '/repos/%s/%s/git/commits/%s' % (OWNER, REPO, head_sha))
    base_tree = commit['tree']['sha']
    print('remote base tree:', base_tree)

    remote = api('GET', '/repos/%s/%s/git/trees/%s?recursive=1' % (OWNER, REPO, base_tree))
    remote_map = {e['path']: e['sha'] for e in remote.get('tree', []) if e['type'] == 'blob'}
    local = local_tree()
    print('remote files:', len(remote_map), '| local files:', len(local))

    changed = [p for p, (mode, sha) in sorted(local.items()) if remote_map.get(p) != sha]
    removed = [p for p in remote_map if p not in local]
    print('changed:', len(changed), '| removed:', len(removed))

    tree_items = []
    for path in changed:
        mode, sha = local[path]
        full = os.path.join(ROOT, path)
        with open(full, 'rb') as fh:
            content = base64.b64encode(fh.read()).decode()
        blob = api('POST', '/repos/%s/%s/git/blobs' % (OWNER, REPO),
                   {'content': content, 'encoding': 'base64'})
        tree_items.append({
            'path': path, 'mode': mode, 'type': 'blob', 'sha': blob['sha'],
        })
        print('  blob', path)

    tree_payload = {'base_tree': base_tree, 'tree': tree_items}
    for path in removed:
        tree_payload['tree'].append({'path': path, 'mode': '100644', 'type': 'blob', 'sha': None})

    new_tree = api('POST', '/repos/%s/%s/git/trees' % (OWNER, REPO), tree_payload)
    print('new tree:', new_tree['sha'])

    msg = subprocess.check_output(
        ['git', '-C', ROOT, 'log', '-1', '--pretty=%s'], text=True).strip()
    new_commit = api('POST', '/repos/%s/%s/git/commits' % (OWNER, REPO), {
        'message': msg or 'update',
        'tree': new_tree['sha'],
        'parents': [head_sha],
    })
    print('new commit:', new_commit['sha'])

    api('PATCH', '/repos/%s/%s/git/refs/heads/main' % (OWNER, REPO),
        {'sha': new_commit['sha'], 'force': False})
    print('ref updated ->', new_commit['sha'])


if __name__ == '__main__':
    main()
