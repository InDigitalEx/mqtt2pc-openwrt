include $(TOPDIR)/rules.mk

PKG_NAME:=mqtt2pc-openwrt
PKG_VERSION:=1.2.0
PKG_RELEASE:=1
PKG_LICENSE:=MIT

LUCI_TITLE:=LuCI support for MQTT PC Control (WoL + SSH)
LUCI_DEPENDS:=+mosquitto-client-nossl +etherwake +luci-base
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
