# Test Ruff Panel locally

Ruff Panel is based on Pterodactyl Panel v1.15.3 and uses Pterodactyl Wings for game servers. The local Compose stack runs the panel, MariaDB and Redis. It binds the panel to loopback on port 8080 and disables reCAPTCHA for local sign-in.

## Start the panel

Install Docker with Compose v2 and Node.js 22 or later. Run the following in the repository directory. The first command generates local credentials without printing them and refuses to overwrite an existing `.env` file.

```sh
node -e "const fs=require('node:fs');const crypto=require('node:crypto');const random=encoding=>crypto.randomBytes(32).toString(encoding);fs.writeFileSync('.env',['RUFF_DB_PASSWORD='+random('hex'),'RUFF_APP_KEY=base64:'+random('base64'),'RUFF_HASHIDS_SALT='+random('hex')].join('\n')+'\n',{flag:'wx',mode:0o600})"
docker compose -f compose.local.yml up --build -d
docker compose -f compose.local.yml exec panel php artisan p:user:make
```

Select administrator when prompted, then sign in at <http://127.0.0.1:8080>. Keep the generated `.env` private and preserve it with the local database. To stop the stack without deleting data, run `docker compose -f compose.local.yml down`.

## Connect a game node

The panel is usable for setup before adding a node. To deploy a game server, set up [Pterodactyl Wings](https://pterodactyl.io/wings/1.0/installing.html) on a Linux host with Docker and add the node and its allocations in the admin panel. Remote Wings hosts need a panel URL they can reach. The loopback configuration above is for panel testing on your own PC.

## Customize the client panel

Sign in as an administrator and open **Appearance** in the client sidebar.
Preview palettes, a panel name, corners, and spacing, then save to apply the
theme to client and sign-in pages.

## Manage Minecraft servers

The client shows **Plugins**, **Mods**, and **Players** according to the server's
egg and your existing file and console permissions. Plugins and Mods manage JAR
files in their respective folders. Restart the server after changing JARs.
Players uses Minecraft's console to list online players and send moderation
commands when the server is running.

For a custom Java Minecraft egg, set the relevant entries in its JSON
`features` array before importing it. Use `minecraft-plugins`,
`minecraft-mods`, or `minecraft-players` for the capabilities the runtime
supports.

Appearance also controls whether the logo is shown and which built-in artwork
appears on sign-in screens.

In **Browse Modrinth**, enter the server's actual Minecraft version and select
its loader. Choose a matching release and install it. Required dependencies are
installed separately. The install requires a reachable Modrinth API and CDN and
a compatible Wings server.

Select a player card to read that player's coordinates or update operator,
whitelist, and ban settings. The access switches read Minecraft's JSON files
when the account has file-content permission. LuckPerms must already be
installed for the permission editor. Leave world context blank for global
permissions.

### Search BukkitDev

Open **Plugins → Browse add-ons → BukkitDev**. BukkitDev uses the CurseForge
API and requires the panel administrator to configure `RUFF_CURSEFORGE_API_KEY`.
Use a key from the CurseForge developer console and keep it on the panel host.
For the local Compose stack, set the key in PowerShell before starting or
updating the panel:

```powershell
$env:RUFF_CURSEFORGE_API_KEY = Read-Host 'CurseForge API key'
docker compose -f compose.local.yml up -d
```

BukkitDev release availability depends on the publisher's download settings and
Minecraft version tags. The Modrinth source still offers Bukkit as a loader.
