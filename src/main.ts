import 'ant-design-vue/dist/reset.css'
import './styles/global.less'

import App from './App.vue'
import router from './router'
import { connectMqtt, registerMqttHandlers } from './services/mqtt'
import { startPresence } from './services/presence'

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')

connectMqtt()
registerMqttHandlers()
// 每秒检查一次设备离线
startPresence()
