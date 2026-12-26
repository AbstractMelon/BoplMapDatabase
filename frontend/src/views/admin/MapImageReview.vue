<template>
    <div class="map-image-review-page">
        <h1>Map Image Review</h1>
        <p>
            This is a page that allows you to easily and quickly view the images inside of a map.
            <br>
            It is meant for moderation purposes by the site admins (thus why it might not be the most user friendly)
            but at least at time of writing it is public because there isn't any sensitive info on this page.
            <br>
            You can easily find a map's ID by viewing <a href="/api/maps/" class="map-api-link" target="_blank" rel="noopener noreferrer">the raw map list</a>
            and searching for the map name, especially if your browser will automatically format it for you.
            <br>
            (despite the `MapUUID` name, map IDs are integer based and not UUID based).
        </p>
        
        <div>
            <button @click="fetchMapsAndSearchAgain">refresh map list</button>
        </div>
        
        <br>

        <div class="search-bar">
            <input
                v-model="mapIDString"
                placeholder="Enter map ID..."
                @input="onSearch"
            />
        </div>

        <div id="map-image-list-container">

        </div>
    </div>
</template>

<script>
import JSZip from 'jszip';
export default {
    data() {
        return {
            mapIDString: "",
            maps: [],
            mapImageInfo: [], // [["<image src>", "<file name or other text description (like a note saying it's the icon)>"], ... etc]
            mapImageDiv: null
        };
    },
    // computed: {
    //     hasActiveSearch() {
    //         return (
    //             Object.values(this.searchParams).some(param => param) ||
    //             this.sortBy !== 'mostRecent' ||
    //             this.currentView !== 'maps'
    //         );
    //     },
    // },
    methods: {
        async fetchData(endpoint, key) {
            try {
                const response = await fetch(endpoint);
                if (!response.ok)
                    throw new Error(
                        `Error fetching ${key}: ${response.statusText}`,
                    );
                const data = await response.json();
                // console.log(
                //     `${key.charAt(0).toUpperCase() + key.slice(1)} data:`,
                //     data,
                // );
                this[key] = data;
                //this.updateFilteredItems();
                // console.log(
                //     `${
                //         key.charAt(0).toUpperCase() + key.slice(1)
                //     } fetched successfully`,
                //     this[key],
                // );
            } catch (error) {
                this.errorMessage = error.message;
                console.error(`Fetch ${key} error:`, error);
            }
        },
        async fetchMaps() {
            console.log("fetching maps.")
            await this.fetchData('/api/maps', 'maps');
            console.log(this.maps);
        },
        async onSearch() {
            for (let i = 0; i < this.maps.length; i++)
            {
                if (String(this.maps[i]["MapUUID"]) == this.mapIDString)
                {
                    console.log("map found");
                    for (let j = 0; j < this.mapImageInfo.length; j++)
                    {
                        console.log("revoking", this.mapImageInfo[j][0]);
                        // the map icon (the version saved separately at least) won't be a blob URL but calling this function on non blob URLs just does nothing,
                        // so we can get away with it perfectly fine.
                        URL.revokeObjectURL(this.mapImageInfo[j][0]);
                    }
                    if (this.mapImageDiv != null)
                    {
                        document.getElementById("map-image-list-container").removeChild(this.mapImageDiv);
                    }
                    this.mapImageInfo = [];
                    let zipData = await (await fetch(`/api/maps/download_butDoNotIncreaseCounter/${this.mapIDString}`)).arrayBuffer();
                    let zipArchive = await JSZip.loadAsync(zipData);
                    console.log(zipArchive);
                    
                    // new maps will end up having the icon twice due to the icon being stored separately and being stored in the zip
                    // (because if the map uses images it could use the map icon as an image) meanwhile old maps have every image stripped out.
                    let iconSrcPath = `/api/maps/assets/mods/${this.mapIDString}`;
                    this.mapImageInfo[0] = [iconSrcPath, "map icon"];

                    this.mapImageDiv = document.createElement("div");
                    this.mapImageDiv.id = "map-image-list";
                    
                    for (let k = 0; k < Object.keys(zipArchive.files).length; k++)
                    {
                        let zippedFilePath = Object.keys(zipArchive.files)[k];
                        console.log(zippedFilePath, zippedFilePath.endsWith(".png"));

                        // map loader determines if an image is a sprite that the lua API can load by checking if the file name ends with .png

                        // <strikethru>I should also look at the boplmap and see if the file path is equal to a file path used by a custom image platform.</strikethru>
                        // wait no I don't even have to do that because current map loader versions use the same system for tracking sprites that can be
                        // spawned from the lua API and for tracking what images can be used as custom platform textures, which means that only files that end with .png
                        // can be used as custom images now.
                        // you might be able to just rename a jpeg file to have a .png extension but both map loader and browsers should handle that fine
                        // because the part that loads the image data itself can load pngs and jpeg files in either case.
                        if (zippedFilePath.endsWith(".png")) 
                        {
                            let imageBlob = await zipArchive.file(zippedFilePath).async('blob');
                            let objUrl = URL.createObjectURL(imageBlob);
                            this.mapImageInfo.push([objUrl, zippedFilePath]);
                        }
                    }
                    console.log(this.mapImageInfo);
                    this.addCurrentImagesToDiv();
                    document.getElementById("map-image-list-container").appendChild(this.mapImageDiv);
                }
                else
                {
                    console.log("map not found");
                }
            }
        },
        async addCurrentImagesToDiv()
        {
            for (let i = 0; i < this.mapImageInfo.length; i++)
            {
                let imgAndImgNoteTextDiv = document.createElement("div");
                imgAndImgNoteTextDiv.class = "img-and-text-div-from-map";

                let imgNote = document.createElement("p");
                imgNote.textContent = this.mapImageInfo[i][1];
                imgAndImgNoteTextDiv.appendChild(imgNote);

                let imageBlob = this.mapImageInfo[i][0];
                let imageInstance = new Image();
                imageInstance.src = imageBlob;
                imgAndImgNoteTextDiv.appendChild(imageInstance);

                imgAndImgNoteTextDiv.appendChild(document.createElement("hr"));

                this.mapImageDiv.appendChild(imgAndImgNoteTextDiv);
            }
        },
        async fetchMapsAndSearchAgain() {
            await this.fetchMaps();
            await this.onSearch();
        }
    },
    mounted() {
        this.fetchMaps();
    },
};
</script>

<style scoped>
.map-api-link {
    text-decoration: underline
}
/* copy pasted from the admin panel */
.map-image-review-page {
    margin: 0 auto;
    padding: 20px;
    font-family: Arial, sans-serif;
    margin-right: 50px;
    margin-left: 50px;
}
.img-and-text-div-from-map {
    display: block;
}
</style>