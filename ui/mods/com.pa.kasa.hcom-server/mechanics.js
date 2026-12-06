(function () {

    loadScript("coui://ui/mods/com.pa.kasa.hcom-server/spec_path.js");

    // ============================================================
    // SHARED UTILITIES
    // ============================================================

    function unitCommand(unitId, unitState, commandType, queueOverride) {
        if (commandType == "altFireSelf") {
            var order = {
                units: [unitId],
                command: 'fire_secondary_weapon',
                location: {
                    planet: unitState.planet,
                    multi_pos: [unitState.pos, unitState.pos]
                },
                queue: queueOverride !== undefined ? queueOverride : true
            };
            api.getWorldView(0).sendOrder(order);
        }
    }

    function doCommand(world, id, planet, usedIdArray, commandType, queueOverride) {
        var two = !_.isArray(id);
        if (two) { id = [id]; }

        if (world) {
            return world.getUnitState(id).then(function (ready) {
                var unitData = this.result;
                var one = !_.isArray(unitData);
                if (one) { unitData = [unitData]; }

                for (var i = 0; i < unitData.length; i++) {
                    if (_.contains(usedIdArray, id[i]) !== true) {
                        if (unitData[i].built_frac == undefined) {
                            if (commandType) {
                                unitCommand(id[i], unitData[i], commandType, queueOverride);
                            } else {
                                api.getWorldView(0).sendOrder({
                                    units: id[i],
                                    command: 'patrol',
                                    location: {
                                        planet: unitData[i].planet,
                                        pos: unitData[i].pos
                                    },
                                    queue: false
                                });
                            }
                            usedIdArray.push(id[i]);
                        }
                    }
                }
                return usedIdArray;
            });
        }
    }

    function fetchArmyUnits(worldView, armyindex, callback) {
        if (!worldView) return;
        var planets = model.planetListState();
        if (!planets || !planets.planets) return;

        for (var planetKey in planets.planets) {
            var planet = planets.planets[planetKey];
            if (planet.id !== undefined || planet.id === 0) {
                var currentPlanet = planet.index;
                worldView.getArmyUnits(armyindex, currentPlanet).then(function (ready) {
                    var army = {};
                    _.forOwn(this.result, function (unitIds, specId) {
                        var spec = hcomSpecPath(specId);
                        army[spec] = (army[spec] || []).concat(unitIds);
                    });
                    callback(army, currentPlanet);
                });
            }
        }
    }

    // ============================================================
    // 1. DEFENSES & FAB TOWERS LOOP (Fast: 5 seconds)
    // ============================================================
    var advancedIdArray = [];
    var defenseUnitsToCommand = [
        ["/pa/units/land/air_defense_adv/air_defense_adv_base.json", "altFireSelf"],
        ["/pa/units/land/air_defense_adv/air_defense_adv_base_2.json", "altFireSelf"],
        ["/pa/units/land/bastion/bastion_base.json", "altFireSelf"],
        ["/pa/units/land/bastion/bastion_base_2.json", "altFireSelf"],
        ["/pa/units/land/aa_defense_long/aa_defense_long_base.json", "altFireSelf"],
        ["/pa/units/land/aa_defense_long/aa_defense_long_base_2.json", "altFireSelf"],
        ["/pa/units/land/artillery_short/artillery_short_base.json", "altFireSelf"],
        ["/pa/units/land/artillery_short/artillery_short_base_2.json", "altFireSelf"],
        ["/pa/units/land/energy_plant_adv/energy_plant_adv_base.json", "altFireSelf"],
        ["/pa/units/land/energy_plant_adv/energy_plant_adv_base_2.json", "altFireSelf"],
        ["/pa/units/land/energy_plant_adv/energy_plant_adv_2_base.json", "altFireSelf"],
        ["/pa/units/land/energy_plant_adv/energy_plant_adv_2_base_2.json", "altFireSelf"],
        ["/pa/units/land/t_metal_extractor_1/t_metal_extractor_1.json", "altFireSelf"],
        ["/pa/units/land/pumpkin/small_pumpkin.json", "altFireSelf"]
    ];

   var defenseAutomation = function () {
    var worldView = api.getWorldView(0);
    var armyindex = model.armyIndex() !== undefined
        ? model.armyIndex()
        : model.armyId();

    if (worldView && armyindex !== undefined) {
        fetchArmyUnits(worldView, armyindex, function (army, currentPlanet) {

            defenseUnitsToCommand.forEach(function (item) {
                if (army.hasOwnProperty(item[0])) {
                    doCommand(
                        worldView,
                        army[item[0]],
                        currentPlanet,
                        [],
                        item[1],
                        true
                    );
                }
            });

            // Process both fabricator towers sequentially.
            var towerCommands = Promise.resolve(advancedIdArray);

            if (army.hasOwnProperty('/pa/units/addon/fab_tower/fab_tower.json')) {
                towerCommands = towerCommands.then(function (ids) {
                    return doCommand(
                        worldView,
                        army['/pa/units/addon/fab_tower/fab_tower.json'],
                        currentPlanet,
                        ids
                    );
                });
            }

            if (army.hasOwnProperty('/pa/units/addon/adv_fab_tower/adv_fab_tower.json')) {
                towerCommands = towerCommands.then(function (ids) {
                    return doCommand(
                        worldView,
                        army['/pa/units/addon/adv_fab_tower/adv_fab_tower.json'],
                        currentPlanet,
                        ids
                    );
                });
            }

            towerCommands.then(function (result) {
                advancedIdArray = result;
            });
        });
    }

    _.delay(defenseAutomation, 5000);
};

    // ============================================================
    // 2. SOLAR MECHANICS LOOP (Steady: 60 seconds)
    // ============================================================
    var solarUnitsToCommand = [
        ["/pa/units/paeiou/solar_cell/solar_cell.json", "altFireSelf"],
        ["/pa/units/land/pumpkin/seed_pumpkin_2.json", "altFireSelf"]
    ];

    var solarAutomation = function () {
        var worldView = api.getWorldView(0);
        var armyindex = model.armyIndex() !== undefined ? model.armyIndex() : model.armyId();

        if (worldView && armyindex !== undefined) {
            fetchArmyUnits(worldView, armyindex, function (army, currentPlanet) {
                solarUnitsToCommand.forEach(function (item) {
                    if (army.hasOwnProperty(item[0])) {
                        doCommand(worldView, army[item[0]], currentPlanet, [], item[1], false);
                    }
                });
            });
        }
        _.delay(solarAutomation, 60000);
    };

    // ============================================================
    // 3. WIND MECHANICS LOOP (Randomized: 10s - 4 minutes)
    // If solar cells activate up to 7 seconds after wind turbine boost small pumpkins will spawn.
    // ============================================================
    var windUnitsToCommand = [
        ["/pa/units/land/wind_turbine/wind_turbine.json", "altFireSelf"],
        ["/pa/units/land/pumpkin/seed_pumpkin.json", "altFireSelf"]
    ];

    var windAutomation = function () {
        var worldView = api.getWorldView(0);
        var armyindex = model.armyIndex() !== undefined ? model.armyIndex() : model.armyId();

        if (worldView && armyindex !== undefined) {
            fetchArmyUnits(worldView, armyindex, function (army, currentPlanet) {
                windUnitsToCommand.forEach(function (item) {
                    if (army.hasOwnProperty(item[0])) {
                        doCommand(worldView, army[item[0]], currentPlanet, [], item[1], true);
                    }
                });
            });
        }
        var delay = 10000 + Math.random() * 230000;
        _.delay(windAutomation, delay);
    };


    // ============================================================
    // 4. STARTING UNITS LOOP (100ms, 5 seconds after commander)
    // ============================================================

    var startingWindowStarted = false;
    var startingWindowEnd = 0;

    // Prevent duplicate orders while asynchronous unit-state queries are pending.
    var startingProcessed = {};
    var startingPending = {};

    var startingUnitsToCommand = [
        "/pa/units/commanders/base_commander/base_commander.json",
        "/pa/units/commanders/imperial_able/imperial_able.json",
        "/pa/units/commanders/imperial_aceal/imperial_aceal.json",
        "/pa/units/commanders/imperial_alpha/imperial_alpha.json",
        "/pa/units/commanders/imperial_aryst0krat/imperial_aryst0krat.json",
        "/pa/units/commanders/imperial_base/imperial_base.json",
        "/pa/units/commanders/imperial_chronoblip/imperial_chronoblip.json",
        "/pa/units/commanders/imperial_delta/imperial_delta.json",
        "/pa/units/commanders/imperial_enzomatrix/imperial_enzomatrix.json",
        "/pa/units/commanders/imperial_fiveleafclover/imperial_fiveleafclover.json",
        "/pa/units/commanders/imperial_gamma/imperial_gamma.json",
        "/pa/units/commanders/imperial_gnugfur/imperial_gnugfur.json",
        "/pa/units/commanders/imperial_invictus/imperial_invictus.json",
        "/pa/units/commanders/imperial_jt100010117/imperial_jt100010117.json",
        "/pa/units/commanders/imperial_kapowaz/imperial_kapowaz.json",
        "/pa/units/commanders/imperial_kevin4001/imperial_kevin4001.json",
        "/pa/units/commanders/imperial_mjon/imperial_mjon.json",
        "/pa/units/commanders/imperial_mostlikely/imperial_mostlikely.json",
        "/pa/units/commanders/imperial_nagasher/imperial_nagasher.json",
        "/pa/units/commanders/imperial_progenitor/imperial_progenitor.json",
        "/pa/units/commanders/imperial_sangudo/imperial_sangudo.json",
        "/pa/units/commanders/imperial_seniorhelix/imperial_seniorhelix.json",
        "/pa/units/commanders/imperial_stelarch/imperial_stelarch.json",
        "/pa/units/commanders/imperial_thechessknight/imperial_thechessknight.json",
        "/pa/units/commanders/imperial_theta/imperial_theta.json",
        "/pa/units/commanders/imperial_toddfather/imperial_toddfather.json",
        "/pa/units/commanders/imperial_tykus24/imperial_tykus24.json",
        "/pa/units/commanders/imperial_vidicarus/imperial_vidicarus.json",
        "/pa/units/commanders/imperial_visionik/imperial_visionik.json",
        "/pa/units/commanders/imperial_fusion/imperial_fusion.json",
        "/pa/units/commanders/quad_ajax/quad_ajax.json",
        "/pa/units/commanders/quad_armalisk/quad_armalisk.json",
        "/pa/units/commanders/quad_base/quad_base.json",
        "/pa/units/commanders/quad_calyx/quad_calyx.json",
        "/pa/units/commanders/quad_commandonut/quad_commandonut.json",
        "/pa/units/commanders/quad_gambitdfa/quad_gambitdfa.json",
        "/pa/units/commanders/quad_locust/quad_locust.json",
        "/pa/units/commanders/quad_mobiousblack/quad_mobiousblack.json",
        "/pa/units/commanders/quad_osiris/quad_osiris.json",
        "/pa/units/commanders/quad_potbelly79/quad_potbelly79.json",
        "/pa/units/commanders/quad_pumpkin/quad_pumpkin.json",
        "/pa/units/commanders/quad_raventhornn/quad_raventhornn.json",
        "/pa/units/commanders/quad_sacrificiallamb/quad_sacrificiallamb.json",
        "/pa/units/commanders/quad_shadowdaemon/quad_shadowdaemon.json",
        "/pa/units/commanders/quad_spartandano/quad_spartandano.json",
        "/pa/units/commanders/quad_spiderofmean/quad_spiderofmean.json",
        "/pa/units/commanders/quad_theflax/quad_theflax.json",
        "/pa/units/commanders/quad_tokamaktech/quad_tokamaktech.json",
        "/pa/units/commanders/quad_twoboots/quad_twoboots.json",
        "/pa/units/commanders/quad_xenosentryprime/quad_xenosentryprime.json",
        "/pa/units/commanders/quad_xinthar/quad_xinthar.json",
        "/pa/units/commanders/quad_zancrowe/quad_zancrowe.json",
        "/pa/units/commanders/raptor_base/raptor_base.json",
        "/pa/units/commanders/raptor_beast/raptor_beast.json",
        "/pa/units/commanders/raptor_beast_king/raptor_beast_king.json",
        "/pa/units/commanders/raptor_beniesk/raptor_beniesk.json",
        "/pa/units/commanders/raptor_betadyne/raptor_betadyne.json",
        "/pa/units/commanders/raptor_centurion/raptor_centurion.json",
        "/pa/units/commanders/raptor_damubbster/raptor_damubbster.json",
        "/pa/units/commanders/raptor_diremachine/raptor_diremachine.json",
        "/pa/units/commanders/raptor_enderstryke71/raptor_enderstryke71.json",
        "/pa/units/commanders/raptor_iwmiked/raptor_iwmiked.json",
        "/pa/units/commanders/raptor_majuju/raptor_majuju.json",
        "/pa/units/commanders/raptor_nefelpitou/raptor_nefelpitou.json",
        "/pa/units/commanders/raptor_nemicus/raptor_nemicus.json",
        "/pa/units/commanders/raptor_raizell/raptor_raizell.json",
        "/pa/units/commanders/raptor_rallus/raptor_rallus.json",
        "/pa/units/commanders/raptor_spz58624/raptor_spz58624.json",
        "/pa/units/commanders/raptor_stickman9000/raptor_stickman9000.json",
        "/pa/units/commanders/raptor_unicorn/raptor_unicorn.json",
        "/pa/units/commanders/raptor_xov/raptor_xov.json",
        "/pa/units/commanders/raptor_zaazzaa/raptor_zaazzaa.json",
        "/pa/units/commanders/tank_aeson/tank_aeson.json",
        "/pa/units/commanders/tank_banditks/tank_banditks.json",
        "/pa/units/commanders/tank_base/tank_base.json",
        "/pa/units/commanders/tank_reaver/tank_reaver.json",
        "/pa/units/commanders/tank_sadiga/tank_sadiga.json",
        "/pa/units/land/landing_capsule/landing_capsule_base.json",
        "/pa/units/land/landing_capsule/starting_metal.json"
    ];

    function isBaseCommander(spec) {
        return spec.indexOf("/pa/units/commanders/") === 0;
    }

    function fireStartingUnit(world, id) {
        if (startingProcessed[id] || startingPending[id]) return;

        startingPending[id] = true;

        Promise.resolve(world.getUnitState([id])).then(function (ready) {

            var unitData = (this && this.result !== undefined)
                ? this.result
                : ready;

            if (!_.isArray(unitData)) unitData = [unitData];

            var state = unitData[0];

            // Do not issue orders outside the initial five-second window.
            if (Date.now() > startingWindowEnd) return;

            // Wait until the unit is fully initialized.
            if (!state || state.built_frac !== undefined || !state.pos)
                return;

            unitCommand(id, state, "altFireSelf", false);

            startingProcessed[id] = true;

            console.log(
                "[Starting Units]",
                "Fired secondary weapon:",
                id
            );

        }).catch(function (error) {
            console.warn("[Starting Units] Unit query failed:", id, error);

        }).then(function () {
            delete startingPending[id];
        });
    }

    var startingAutomation = function () {
console.log("[Starting Units] Polling started");
        var worldView = api.getWorldView(0);
        var armyindex = model.armyIndex() !== undefined
            ? model.armyIndex()
            : model.armyId();

        if (!worldView || armyindex === undefined) {
            _.delay(startingAutomation, 100);
            return;
        }
console.log("[Starting Units] Scanning army:", armyindex);
        fetchArmyUnits(worldView, armyindex, function (army) {
console.log("[Starting Units] Army specs:", Object.keys(army));
            // Wait for the base commander to appear.
            if (!startingWindowStarted) {

                var commanderFound = Object.keys(army).some(function (spec) {
                    return isBaseCommander(spec) &&
                           army[spec] &&
                           army[spec].length > 0;
                });

                if (commanderFound) {
                    startingWindowStarted = true;
                    startingWindowEnd = Date.now() + 5000;

                    console.log(
                        "[Starting Units]",
                        "Commander detected. Starting 5-second window."
                    );
                }
            }

            // Process all three units during the initial window.
            if (startingWindowStarted &&
                Date.now() <= startingWindowEnd) {

                startingUnitsToCommand.forEach(function (spec) {

                    if (!army.hasOwnProperty(spec)) return;

                    army[spec].forEach(function (id) {
                        fireStartingUnit(worldView, id);
                    });

                });
            }
        });

        // Stop polling after the initial window.
        if (startingWindowStarted && Date.now() > startingWindowEnd)
            return;

        _.delay(startingAutomation, 100);
    };


    // ============================================================
    // START ALL LOOPS INDEPENDENTLY
    // ============================================================
    defenseAutomation();
    solarAutomation();
    windAutomation();
    startingAutomation();

})();