const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { isAuthenticated, isAdmin } = require('../middleware/auth');
const {
    readLogs,
    readUser,
    writeUser,
    usersDir,
    logLogs,
    updateToLatest,
} = require('../database');

router.get('/users', isAuthenticated, isAdmin, (req, res) => {
    // I'd prefer if site admins didn't see people's password hashes.
    const usersInfoWithoutThePasswordHash = fs
        .readdirSync(usersDir)
        .map(file => readUser(file.replace('.json', '')))
        .map(({ password, ...userInfoWithoutThePasswordHash }) => userInfoWithoutThePasswordHash);
    res.json(usersInfoWithoutThePasswordHash);
});

router.get('/update', isAuthenticated, isAdmin, async (req, res) => {
    try {
        const result = await updateToLatest();
        res.json({
            message: 'Update completed',
            ...result,
        });
    } catch (error) {
        console.error('Failed to run updateToLatest:', error);
        res.status(500).json({ message: 'Update failed' });
    }
});

router.post('/deploy', (req, res) => {
    const { deployToken } = req.body;
    const expectedToken = process.env.DEPLOY_TOKEN;

    if (deployToken === expectedToken) {
        const updateCommand =
            'cd ../ && git fetch origin && git reset --hard origin/main && cd .. && npm run update';

        res.json({ message: 'Update command started executing' });

        exec(updateCommand, { cwd: __dirname }, (error, stdout, stderr) => {
            if (error) {
                console.error(`exec error: ${error}`);
                console.error(`stderr: ${stderr}`);
                return;
            }
            console.log(`stdout: ${stdout}`);
        });
    } else {
        res.status(403).json({ message: 'Forbidden: Invalid deploy token' });
    }
});

router.get('/logs', isAuthenticated, isAdmin, (req, res) => {
    let logs = readLogs();
    // censor any password hashes that the log may contain when the logs are accessed via this endpoint instead of directly by the server's `Logs.json` file.
    for (i = 0; i < logs.length; i++)
    {
        if (logs[i]["action"] == "Updated user")
        {
            if ("password" in logs[i]["data"]["updatedUserData"])
            {
                logs[i]["data"]["updatedUserData"]["password"] = "(password hash is censored when logs are viewed from the website itself)"
            }
        }
    }
    res.json(logs);
});

router.get('/users/:username', isAuthenticated, isAdmin, (req, res) => {
    const user = readUser(req.params.username);
    if (user) {
        const { password, ...userInfoWithoutThePasswordHash } = user;
        res.json(userInfoWithoutThePasswordHash);
    } else {
        res.status(404).json({ message: 'User not found' });
    }
});

router.delete('/users/:username', isAuthenticated, isAdmin, (req, res) => {
    const userFilePath = path.join(usersDir, `${req.params.username}.json`);
    if (fs.existsSync(userFilePath)) {
        fs.unlinkSync(userFilePath);
        res.json({ message: 'User deleted successfully' });
    } else {
        res.status(404).json({ message: 'User not found' });
    }
});

router.put('/users/:username', isAuthenticated, isAdmin, (req, res) => {
    const username = req.params.username;
    const updatedUserData = req.body;

    // Fetch the existing user data
    const user = readUser(username);
    if (!user) {
        return res.status(404).json({ message: 'User not found' });
    }

    // Update the user data

    // kijetesantakalu:
    // (properties that updatedUserData does not contain (IE, the password hash) will remain unchanged)
    // this does mean that an admin can set the password hash by manually adding that field to the json.
    // but I think that's fine because the site admins are trusted.
    // site admins can't see the password hash now but I think letting them change it is fine.
    // (also yeah admins get to see user tokens because in my opinion they should be able to get into accounts if they have a reason to,
    // and because the token doesn't contain any sensitive info, unlike the password hashes which are still very much sensitive,
    // even if just knowing the hash shouldn't be immediately dangerous on its own because bcrypt should be a cryptographically secure hash for passwords).
    const updatedUser = { ...user, ...updatedUserData };

    // Save the updated user data to the filesystem
    writeUser(username, updatedUser);

    // Log the update action
    logLogs('Updated user', { username, updatedUserData });

    res.json({ message: 'User updated successfully' });
});

module.exports = router;
