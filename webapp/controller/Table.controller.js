sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/core/Fragment",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/ui/comp/smartvariants/PersonalizableInfo"
], function (Controller, Fragment, JSONModel, Filter, FilterOperator, PersonalizableInfo) {
  "use strict";

  return Controller.extend("app.tablesearch.controller.Table", {

    onInit: function () {
      
      this.oFilterBar = this.byId("filterbar");
      this.oTable     = this.byId("airlineTable");
      this.oSVM       = this.byId("vmFilter"); 

      this.fetchData            = this.fetchData.bind(this);
      this.applyData            = this.applyData.bind(this);
      this.getFiltersWithValues = this.getFiltersWithValues.bind(this);

      this.oFilterBar.registerFetchData(this.fetchData);
      this.oFilterBar.registerApplyData(this.applyData);
      this.oFilterBar.registerGetFiltersWithValues(this.getFiltersWithValues);

      if (this.oSVM) {
        var oPersInfo = new PersonalizableInfo({
          type: "filterBar",
          keyName: "persistencyKey",
          dataSource: "",
          control: this.oFilterBar
        });
        this.oSVM.addPersonalizableControl(oPersInfo);
        this.oSVM.initialise(function () {}, this.oFilterBar);
      }
    },

    fetchData: function () {
      return this.oFilterBar.getAllFilterItems().map(function (oItem) {
        var oCtrl = oItem.getControl();
        var sVal  = (oCtrl && oCtrl.getValue) ? oCtrl.getValue() : "";
        return {
          groupName: oItem.getGroupName(),
          fieldName: oItem.getName(),
          fieldData: sVal 
        };
      });
    },

    applyData: function (aData) {
      aData.forEach(function (oState) {
        var oCtrl = this.oFilterBar.determineControlByName(oState.fieldName, oState.groupName);
        if (oCtrl && oCtrl.setValue) {
          oCtrl.setValue(oState.fieldData || "");
        }
      }, this);

      if (this.oTable && this.oTable.setShowOverlay) {
        this.oTable.setShowOverlay(true); 
      }
    },

    getFiltersWithValues: function () {
      return this.oFilterBar.getFilterGroupItems().filter(function (oItem) {
        var oCtrl = oItem.getControl();
        return !!(oCtrl && oCtrl.getValue && oCtrl.getValue());
      });
    },

  
    onFilterChange: function (oEvent) {
      if (this.oSVM && this.oSVM.currentVariantSetModified) {
        this.oSVM.currentVariantSetModified(true);
      }
      if (this.oTable && this.oTable.setShowOverlay) {
        this.oTable.setShowOverlay(true);
      }
    },

    onAfterVariantLoad: function () {
      if (this.oTable && this.oTable.setShowOverlay) {
        this.oTable.setShowOverlay(true);
      }
    },

    onSearch: function () {
      var ids = ["inAirline","inConn","inDepart","inArrival"];
      this._applyFilters(ids);

      if (this.oTable && this.oTable.setShowOverlay) {
        this.oTable.setShowOverlay(false);
      }

      this._clearInputs(ids);
    },

    onValueHelpRequest: function (oEvent) {
      const oInput = oEvent.getSource();
      const sId = oInput.getId();

      const fieldMap = {
        "Airline": "airline",
        "Conn": "connectionNumber",
        "Depart": "departCity",
        "Arrival": "arrivalCity"
      };

      const suffix = Object.keys(fieldMap).find(key => sId.includes(key));
      const sField = fieldMap[suffix];
      const sTitle = "Select " + suffix;

      this._vhContext = { input: oInput, field: sField };

      const aData = this.getView().getModel().getProperty("/connections") || [];
      const aDistinct = [...new Set(aData.map(d => d[sField]))]
        .filter(Boolean)
        .sort()
        .map(v => ({ text: v }));

      const oVHModel = new JSONModel({ title: sTitle, items: aDistinct });

      const oView = this.getView();
      if (!this._pVHDialog) {
        this._pVHDialog = Fragment.load({
          id: oView.getId(),
          name: "app.tablesearch.fragments.ValueHelp",
          controller: this
        }).then(d => {
          oView.addDependent(d);
          return d;
        });
      }

      this._pVHDialog.then(dialog => {
        dialog.setModel(oVHModel, "vh");
        dialog.open();
      });
    },
    
    onVHSearch: function (oEvent) {
      const sQuery = oEvent.getParameter("value") || "";
      const oBinding = oEvent.getSource().getBinding("items");
      oBinding.filter(sQuery ? [new Filter("text", FilterOperator.Contains, sQuery)] : []);
    },

    onVHConfirm: function (oEvent) {
      const oItem = oEvent.getParameter("selectedItem");
      if (oItem && this._vhContext) {
        this._vhContext.input.setValue(oItem.getTitle());

        const keep = this._vhContext.input.getId().split("--").pop();
        const all = ["inAirline","inConn","inDepart","inArrival",
                     "dlgAirline","dlgConn","dlgDepart","dlgArrival"];
        const toClear = all.filter(id => !id.endsWith(keep));
        this._clearInputs(toClear);
      }
      this._vhContext = null;
    },

    onVHCancel: function () {
      this._vhContext = null;
    },

    openFilterFragment: function () {
      const oView = this.getView();
      if (!this._pDialog) {
        this._pDialog = Fragment.load({
          id: oView.getId(),
          name: "app.tablesearch.fragments.Filter",
          controller: this
        }).then(d => {
          oView.addDependent(d);
          return d;
        });
      }
      this._pDialog.then(d => d.open());
    },

    onFragmentCancel: function () {
      this.byId("filterDialog")?.close();
    },

    onFragmentGo: function () {
      const ids = ["dlgAirline","dlgConn","dlgDepart","dlgArrival"];

      ["Airline","Conn","Depart","Arrival"].forEach(key => {
        this.byId("in" + key)?.setValue(this.byId("dlg" + key)?.getValue());
      });

      this._applyFilters(ids);

      this.byId("filterDialog")?.close();
      this._clearInputs(ids);

      if (this.oTable && this.oTable.setShowOverlay) {
        this.oTable.setShowOverlay(false);
      }
    },


    _clearInputs: function (aIds) {
      aIds.forEach(id => {
        this.byId(id)?.setValue("");
      });
    },

    _applyFilters: function (aIds) {
      const fieldMap = {
        "Airline": "airline",
        "Conn": "connectionNumber",
        "Depart": "departCity",
        "Arrival": "arrivalCity"
      };

      const aFilters = aIds
        .map(id => {
          const key = Object.keys(fieldMap).find(k => id.includes(k));
          const value = this.byId(id)?.getValue();
          return value ? new Filter(fieldMap[key], FilterOperator.Contains, value) : null;
        })
        .filter(Boolean);

      const oBinding = this.byId("airlineTable")?.getBinding("items");
      oBinding?.filter(aFilters);
    }

  });
});
``