<template>
    <div class="admin-panel">
        <h1>Admin Panel</h1>
        <p>
            This page may contain sensitive information in some places. Do not livestream your screen while viewing this page unless only other site admins
            can access the stream.
        </p>

        <button @click="updateToLatest" class="btn-primary">
            Update to Latest
        </button>

        <p>
            Click this link to open the <a href="/map-image-review" class="map-image-review-link" target="_blank" rel="noopener noreferrer">map image preview page</a>
            in another tab.
        </p>

        <UserList
            :users="users"
            @delete-user="deleteUser"
            @open-edit-modal="openEditModal"
        />
        <MapList
            :maps="maps"
            @delete-map="deleteMap"
            @open-edit-modal="openEditModal"
        />
        <UploadVersion />
        <Logs
            :logs="paginatedLogs"
            :current-page="currentPage"
            :total-pages="totalPages"
            @next-page="nextPage"
            @previous-page="previousPage"
        />
        <EditModal
            v-if="isEditModalOpen"
            :edit-type="editType"
            :selected-user="selectedUser"
            :selected-map="selectedMap"
            v-model:raw-user-json="rawUserJson"
            v-model:raw-map-json="rawMapJson"
            @close="closeEditModal"
            @save="saveChanges"
        />
    </div>
</template>

<script>
import UserList from './UserList.vue';
import MapList from './MapList.vue';
import Logs from './Logs.vue';
import EditModal from './EditModal.vue';
import UploadVersion from './UploadVersion.vue';

export default {
    components: {
        UserList,
        MapList,
        Logs,
        EditModal,
        UploadVersion,
    },
    data() {
        return {
            users: [],
            maps: [],
            logs: [],
            currentPage: 1,
            logsPerPage: 100, // we might as well show a lot of logs per page, the whole json is sent at once anyway.
            isEditModalOpen: false,
            editType: '',
            selectedUser: null,
            selectedMap: null,
            rawUserJson: '',
            rawMapJson: '',
        };
    },
    computed: {
        paginatedLogs() {
            const start = (this.currentPage - 1) * this.logsPerPage;
            const end = start + this.logsPerPage;
            return this.sortedLogs.slice(start, end);
        },
        sortedLogs() { 
            return this.logs.sort(
                (a, b) => new Date(b.timestamp) - new Date(a.timestamp),
            );
        },
        totalPages() {
            return Math.ceil(this.logs.length / this.logsPerPage);
        },
    },
    created() {
        this.fetchUsers();
        this.fetchMaps();
        this.fetchLogs();
    },
    methods: {
        async fetchUsers() {
            const response = await fetch('/api/admin/users', {
                credentials: 'include',
            });
            this.users = await response.json();
        },
        async fetchMaps() {
            const response = await fetch('/api/maps', {
                credentials: 'include',
            });
            this.maps = await response.json();
        },
        async fetchLogs() {
            const response = await fetch('/api/admin/logs', {
                credentials: 'include',
            });
            this.logs = await response.json();
        },
        async updateToLatest() {
            const response = await fetch('/api/admin/update', {
                credentials: 'include',
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'Update failed');
            }

            await Promise.all([this.fetchMaps(), this.fetchLogs()]);
            alert(
                `${result.message}. Compressed ${result.compressedCount} image(s).`,
            );
        },
        openEditModal(type, item) {
            console.log("openEditModal");
            this.editType = type;
            if (type === 'user') {
                this.selectedUser = { ...item };
                this.rawUserJson = JSON.stringify(this.selectedUser, null, 2);
            } else if (type === 'map') {
                this.selectedMap = { ...item };
                this.rawMapJson = JSON.stringify(this.selectedMap, null, 2);
            }
            this.isEditModalOpen = true;
        },
        closeEditModal() {
            this.isEditModalOpen = false;
            this.selectedUser = null;
            this.selectedMap = null;
        },
        async saveChanges() {
            console.log(this.editType);
            try
            {
                if (this.editType === 'user') {
                    const updatedUser = JSON.parse(this.rawUserJson);
                    // maybe this should be the updated username but changing usernames would be broken right now anyway.
                    // it might work but I'm pretty sure it won't from my previous testing so I'll just say it's unsupported.
                    // there hasn't really been any demand for making username changes possible from users or admins so I don't really have the will to implement it.
                    await fetch(`/api/admin/users/${this.selectedUser.username}`, {
                        method: 'PUT',
                        credentials: 'include',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(updatedUser),
                    });
                    this.fetchUsers(); // Refresh user list
                } else if (this.editType === 'map') {
                    const updatedMap = JSON.parse(this.rawMapJson);
                    await fetch(`/api/maps/${updatedMap.MapUUID}`, {
                        method: 'PUT',
                        credentials: 'include',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(updatedMap),
                    });
                    this.fetchMaps(); // Refresh map list
                }
                this.closeEditModal();
            }
            catch (err)
            {
                console.log("error while trying to save changes:\n", err)
                alert("error while trying to save changes. is your json syntax valid? error:\n" + err);
            }
        },
        // async updateUserFromJson() {
        //     try {
        //         const updatedUser = JSON.parse(this.rawUserJson);
        //         await fetch(`/api/admin/users/${updatedUser.username}`, {
        //             method: 'PUT',
        //             credentials: 'include',
        //             headers: {
        //                 'Content-Type': 'application/json',
        //             },
        //             body: JSON.stringify(updatedUser),
        //         });
        //         await this.fetchUsers(); // Refresh user list
        //     } catch (error) {
        //         console.error('Error updating user:', error);
        //     }
        // },
        // async updateMapFromJson() {
        //     try {
        //         const updatedMap = JSON.parse(this.rawMapJson);
        //         await fetch(`/api/maps/${updatedMap.MapUUID}`, {
        //             method: 'PUT',
        //             credentials: 'include',
        //             headers: {
        //                 'Content-Type': 'application/json',
        //             },
        //             body: JSON.stringify(updatedMap),
        //         });
        //         await this.fetchMaps(); // Refresh map list
        //     } catch (error) {
        //         console.error('Error updating map:', error);
        //     }
        // },
        async deleteUser(username) {
            if (confirm(`Are you sure you want to delete user ${username}?`)) {
                try {
                    const response = await fetch(
                        `/api/admin/users/${username}`,
                        {
                            method: 'DELETE',
                            credentials: 'include',
                        },
                    );
                    if (!response.ok) throw new Error('Failed to delete user');
                    this.fetchUsers();
                } catch (error) {
                    console.error('Failed to delete user:', error);
                }
            }
        },
        async deleteMap(mapUUID) {
            if (confirm(`Are you sure you want to delete map ${mapUUID}?`)) {
                try {
                    const response = await fetch(`/api/maps/${mapUUID}`, {
                        method: 'DELETE',
                        credentials: 'include',
                    });
                    if (!response.ok) throw new Error('Failed to delete map');
                    this.fetchMaps();
                } catch (error) {
                    console.error('Failed to delete map:', error);
                }
            }
        },
        formatTimestamp(timestamp) {
            const date = new Date(timestamp);
            return date.toLocaleString();
        },
        nextPage() {
            if (this.currentPage < this.totalPages) {
                this.currentPage++;
            }
        },
        previousPage() {
            if (this.currentPage > 1) {
                this.currentPage--;
            }
        },
    },
};
</script>

<style scoped>
.admin-panel {
    margin: 0 auto;
    padding: 20px;
    font-family: Arial, sans-serif;
    margin-right: 50px;
    margin-left: 50px;
}

button {
    margin-right: 10px;
    background-color: #007bff;
    color: white;
    border: none;
    padding: 8px 12px;
    border-radius: 5px;
    cursor: pointer;
    transition: background-color 0.3s;
}

button:hover {
    background-color: #0056b3;
}
h1 {
    text-align: center;
    color: #ffffff;
}
h2 {
    color: #ffffff;
    border-bottom: 2px solid #007bff;
    padding-bottom: 5px;
}
.map-image-review-link {
    text-decoration: underline
}
</style>
