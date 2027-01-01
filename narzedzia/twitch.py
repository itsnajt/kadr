#!/usr/bin/env python3
"""Zapisuje w twitch/app.json liste plikow aktualnej aplikacji Twitcha na telewizory."""
import json, os, re, sys, urllib.request
t = urllib.request.urlopen(urllib.request.Request('https://vidaa.tv.twitch.tv/', headers={'User-Agent': 'Mozilla/5.0'}), timeout=30).read().decode()
a = {'buildId': re.search(r'"buildId":"([\w-]+)"', t).group(1), 'scripts': re.findall(r'<script src="(/_next/static/[\w/.-]+\.js)"', t)}
if len(a['scripts']) < 6: sys.exit('Za malo plikow, strona Twitcha sie zmienila')
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'twitch', 'app.json')
open(p, 'w').write(json.dumps(a, indent=1) + '\n'); print(a['buildId'], len(a['scripts']))
