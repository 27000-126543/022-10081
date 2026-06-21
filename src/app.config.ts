export default defineAppConfig({
  pages: [
    'pages/inventory-map/index',
    'pages/transfer-suggest/index',
    'pages/approval/index',
    'pages/logistics/index',
    'pages/review/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#1890ff',
    navigationBarTitleText: '玻尿酸效期调拨',
    navigationBarTextStyle: 'white',
    backgroundColor: '#f5f7fa'
  },
  tabBar: {
    color: '#86909c',
    selectedColor: '#1890ff',
    backgroundColor: '#ffffff',
    borderStyle: 'black',
    list: [
      {
        pagePath: 'pages/inventory-map/index',
        text: '库存地图'
      },
      {
        pagePath: 'pages/transfer-suggest/index',
        text: '调拨建议'
      },
      {
        pagePath: 'pages/approval/index',
        text: '申请审批'
      },
      {
        pagePath: 'pages/logistics/index',
        text: '物流交接'
      },
      {
        pagePath: 'pages/review/index',
        text: '结果复盘'
      }
    ]
  }
})
