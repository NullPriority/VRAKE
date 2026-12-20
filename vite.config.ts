import {defineConfig} from 'vite'
export default defineConfig({
 base:'/VRAKE/',
 worker:{format:'es'},
 build:{target:'es2022'},
 server:{strictPort:true},
 optimizeDeps:{entries:['index.html'],include:['three/webgpu','three/tsl','three/addons/controls/OrbitControls.js','three/addons/utils/BufferGeometryUtils.js','three/addons/tsl/display/BloomNode.js','tweakpane','@dimforge/rapier3d-deterministic-compat']}
})

