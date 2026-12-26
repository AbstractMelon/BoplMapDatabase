<template>
    <div class="settings-container">
        <header>
            <h1>User Settings</h1>
        </header>

        <!--
        <div class="form-section">
            <h2>Change Username</h2>
            <input
                type="text"
                v-model="newUsername"
                placeholder="New Username"
            />
            <button @click="updateUsername">Update Username</button>
        </div>
        -->

        <div class="form-section">
            <div v-if="errorMessage" class="alert-box">
                <span class="close-btn" @click="closeAlert">&times;</span>
                {{ errorMessage }}
            </div>

            <form  @submit.prevent="updatePassword">
                <h2>Change Password</h2>
                <input
                    type="password"
                    v-model="oldPassword"
                    placeholder="Old Password"
                    autocomplete="current-password"
                />
                <input
                    type="password"
                    v-model="newPassword"
                    placeholder="New Password"
                    autocomplete="new-password"
                />
                <button type="submit">Update Password</button>
            </form>
        </div>

        <hr>

        <button @click="logout">Logout</button>
    </div>
</template>

<script>
import authUtils from "../../utils/auth";
import userUtils from "../../utils/user";

export default {
    data() {
        return {
            //newUsername: '',
            newPassword: '',
            oldPassword: '',
            currentUsername: '',
            errorMessage: ''
        };
    },
    methods: {
        // ok yes in theory I could implement this but due to the fact that the existing backend code tends to use the username as a unique
        // identifier for each user, I think I'm going to leave it unimplemented. the userId thing is just never really used.
        // hmmm...
        // maybe I'll implement it?
        // ehh...
        // ok look if I do implement it though I'll have to overhaul a fair amount of stuff and change stuff that uses your usename to
        // use your account ID instead.
        // the main thing I'd have to look out for would be preventing you from merging/overwriting your account with somebody else's
        // via changing your username to their username, and general stuff like that.
        // I'll just have it be unimplemented and say that if anybody wants a username change that they can DM me because as a site admin
        // I can change that for them. though even that would require being able to update everything that had the old username.

        // ok I ended up making an annoucement in the discord that asked people to react to the message if they wanted to change their username
        // on the site, so that I could see if there'd be enough demand for me to justify implementing it.

        // (this is just broken right now and should realistically be its own endpoint in the API instead of using the admin one for some reason).
        // async updateUsername() {
        //     try {
        //         await fetch(
        //             `/api/admin/users/${this.currentUsername}`,
        //             {
        //                 method: "PUT",
        //                 username: this.newUsername,
        //             },
        //         );
        //         this.currentUsername = this.newUsername;
        //         alert('Username updated successfully!');
        //     } catch (error) {
        //         console.error(error);
        //         alert('Failed to update username.');
        //     }
        // },
        async updatePassword() {
            try {
                console.log(JSON.stringify({"oldPassword": this.oldPassword, "newPassword": this.newPassword}));
                const response = await fetch("/api/user/update-setting/password",
                    {
                        method: "POST",
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({oldPassword: this.oldPassword, newPassword: this.newPassword})
                    }
                );
                if (!response.ok)
                {
                    const messageJson = await response.json();
                    this.errorMessage = messageJson.message;
                    return;
                    //throw new Error(asdf.message);
                }
                alert('Password updated successfully!');
                // reload the page so that the browser's password manager update popup appears.
                this.$router.push("/user/settings");
            } catch (error) {
                console.error(error);
                alert('Failed to update password. ' + error);
            }
        },
        async logout() {
            await fetch('/api/logout', {method: "POST"});
            this.$router.push('/login');
        },
        closeAlert() {
            this.errorMessage = '';
        },
    },
    // mounted() {
    // },
    async created() 
    {
        let isSignedIn = await authUtils.isLoggedIn();
        if (isSignedIn) {
            this.currentUsername = userUtils.getUsername(await userUtils.fetchUserData());
            console.log(this.currentUsername);
        }
        else
        {
            alert("uhhh... how have you managed to access this page while not being logged in???? what????");
        }
    }
};
</script>

<style scoped>
.settings-container {
    padding: 20px;
    background-color: var(--bgcol);
    color: var(--textcol);
}

header {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.form-section {
    margin: 20px 0;
}

button {
    padding: 10px;
    background-color: var(--accent);
    color: var(--textcol);
    border: none;
    border-radius: 5px;
    cursor: pointer;
}

button:hover {
    background-color: #2f5dbb;
}
input {
    display: block;
    padding: 10px;
    margin: 0.5rem 0;
    border: 1px solid #ccc;
    border-radius: 4px;
    transition: border-color 0.3s;
}
/* given that this is now copy pasted in 3 places (the other 2 being the sign up and log in pages respectively),
maybe it should be made into its own component. right now though at least I don't think that's worth the effort.
if it was gonna be reused again another time then maybe but I don't exactly imagine this site is getting many
more updates in the future anyway so right now I think it's fine. */
/* well ok now I've very slightly edited it but whatever. */
.alert-box {
    background-color: #ff4c4c;
    color: white;
    border: 2px solid #c62828;
    border-radius: 5px;
    padding: 1rem;
    padding-right: 30px;
    position: relative;
    text-align: left;
    width: max-content;
    display: inline-block;
}
.close-btn {
    position: absolute;
    top: 5px;
    right: 10px;
    cursor: pointer;
    font-size: 1.2rem;
}
</style>
