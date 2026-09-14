use crate::plugin_contracts::{
    Capability, CapabilityGrant, ContributionDescriptor, ContributionId, ContributionKind,
    ContributionRegistration, PluginId,
};
use std::{
    collections::{BTreeMap, BTreeSet},
    fmt,
    sync::{Arc, Mutex},
};

/// Rust-owned registry for dynamic contributions. It deliberately stores only
/// validated metadata; execution remains bound to a later opaque invocation.
#[derive(Default)]
pub struct ContributionBroker {
    registrations: BTreeMap<ContributionId, ContributionRegistration>,
    latest_generation: BTreeMap<PluginId, u64>,
}

impl ContributionBroker {
    pub fn register_generation(
        &mut self,
        grant: &CapabilityGrant,
        registrations: Vec<ContributionRegistration>,
    ) -> Result<(), ContributionBrokerError> {
        grant
            .validate()
            .map_err(ContributionBrokerError::InvalidGrant)?;
        let owner = registrations
            .first()
            .map(|registration| registration.owner.clone())
            .ok_or(ContributionBrokerError::EmptyGeneration)?;

        if owner.plugin_id != grant.plugin_id {
            return Err(ContributionBrokerError::GrantOwnerMismatch);
        }
        if self
            .latest_generation
            .get(&owner.plugin_id)
            .is_some_and(|generation| owner.generation <= *generation)
        {
            return Err(ContributionBrokerError::StaleGeneration);
        }

        let mut next = self.registrations.clone();
        next.retain(|_, registration| registration.owner.plugin_id != owner.plugin_id);
        let mut contribution_ids = BTreeSet::new();

        for registration in registrations {
            registration
                .validate()
                .map_err(ContributionBrokerError::InvalidRegistration)?;
            if registration.owner != owner {
                return Err(ContributionBrokerError::MixedGeneration);
            }
            let required_capability = capability_for(registration.kind);
            if !grant.permits(required_capability) {
                return Err(ContributionBrokerError::CapabilityDenied(
                    required_capability,
                ));
            }
            if !contribution_ids.insert(registration.contribution_id.clone()) {
                return Err(ContributionBrokerError::DuplicateContributionId);
            }
            if let Some(existing) = next.get(&registration.contribution_id) {
                if existing.owner.plugin_id != owner.plugin_id {
                    return Err(ContributionBrokerError::ContributionIdCollision);
                }
            }
            next.insert(registration.contribution_id.clone(), registration);
        }

        for registration in next.values().filter(|registration| {
            registration.owner == owner && registration.kind == ContributionKind::Toolbar
        }) {
            let Some(command_id) = registration.command_id.as_ref() else {
                return Err(ContributionBrokerError::MissingToolbarCommand);
            };
            if !matches!(
                next.get(command_id),
                Some(command)
                    if command.owner == owner && command.kind == ContributionKind::Command
            ) {
                return Err(ContributionBrokerError::MissingToolbarCommand);
            }
        }

        self.registrations = next;
        self.latest_generation
            .insert(owner.plugin_id, owner.generation);
        Ok(())
    }

    pub fn get(&self, contribution_id: &ContributionId) -> Option<&ContributionRegistration> {
        self.registrations.get(contribution_id)
    }

    pub fn registrations_for(&self, plugin_id: &PluginId) -> Vec<&ContributionRegistration> {
        self.registrations
            .values()
            .filter(|registration| &registration.owner.plugin_id == plugin_id)
            .collect()
    }

    pub fn command_descriptors(&self) -> Vec<(&ContributionId, &ContributionDescriptor)> {
        self.registrations
            .iter()
            .filter_map(|(id, registration)| {
                (registration.kind == ContributionKind::Command)
                    .then_some((id, &registration.descriptor))
            })
            .collect()
    }

    pub fn revoke_plugin(&mut self, plugin_id: &PluginId) {
        self.registrations
            .retain(|_, registration| &registration.owner.plugin_id != plugin_id);
    }
}

#[derive(Default)]
pub struct ContributionBrokerState {
    broker: Arc<Mutex<ContributionBroker>>,
}

impl Clone for ContributionBrokerState {
    fn clone(&self) -> Self {
        Self {
            broker: self.broker.clone(),
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandContributionDescriptor {
    pub id: String,
    pub label: String,
    pub category: Option<String>,
    pub icon: Option<String>,
    pub has_visible_predicate: bool,
    pub has_enabled_predicate: bool,
}

impl ContributionBrokerState {
    pub fn register_generation(
        &self,
        grant: &CapabilityGrant,
        registrations: Vec<ContributionRegistration>,
    ) -> Result<(), ContributionBrokerError> {
        self.broker
            .lock()
            .map_err(|_| ContributionBrokerError::StateUnavailable)?
            .register_generation(grant, registrations)
    }

    pub fn command(&self, contribution_id: &ContributionId) -> Option<ContributionRegistration> {
        self.broker
            .lock()
            .ok()?
            .get(contribution_id)
            .filter(|registration| registration.kind == ContributionKind::Command)
            .cloned()
    }

    pub fn revoke_plugin(&self, plugin_id: &PluginId) {
        if let Ok(mut broker) = self.broker.lock() {
            broker.revoke_plugin(plugin_id);
        }
    }

    pub fn command_descriptors_for(
        &self,
        plugin_id: &PluginId,
    ) -> Vec<CommandContributionDescriptor> {
        let Ok(broker) = self.broker.lock() else {
            return Vec::new();
        };
        broker
            .registrations_for(plugin_id)
            .into_iter()
            .filter(|registration| registration.kind == ContributionKind::Command)
            .map(|registration| CommandContributionDescriptor {
                id: registration.contribution_id.as_str().to_string(),
                label: registration.descriptor.label.clone(),
                category: registration.descriptor.category.clone(),
                icon: registration.descriptor.icon.clone(),
                has_visible_predicate: registration.visible_callback_id.is_some(),
                has_enabled_predicate: registration.enabled_callback_id.is_some(),
            })
            .collect()
    }
}

fn capability_for(kind: ContributionKind) -> Capability {
    match kind {
        ContributionKind::Command => Capability::CommandsRegister,
        ContributionKind::Toolbar => Capability::ToolbarRegister,
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum ContributionBrokerError {
    CapabilityDenied(Capability),
    ContributionIdCollision,
    DuplicateContributionId,
    EmptyGeneration,
    GrantOwnerMismatch,
    InvalidGrant(crate::plugin_contracts::ContractError),
    InvalidRegistration(crate::plugin_contracts::ContractError),
    MixedGeneration,
    MissingToolbarCommand,
    StateUnavailable,
    StaleGeneration,
}

impl fmt::Display for ContributionBrokerError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let message = match self {
            Self::CapabilityDenied(_) => "the contribution capability is not granted",
            Self::ContributionIdCollision => "a different plugin already owns this contribution ID",
            Self::DuplicateContributionId => "a contribution generation contains a duplicate ID",
            Self::EmptyGeneration => "a contribution generation must contain a registration",
            Self::GrantOwnerMismatch => "the capability grant belongs to a different plugin",
            Self::InvalidGrant(error) | Self::InvalidRegistration(error) => {
                return error.fmt(formatter)
            }
            Self::MixedGeneration => "registrations must belong to one plugin generation",
            Self::MissingToolbarCommand => {
                "a toolbar contribution must target a command from its generation"
            }
            Self::StateUnavailable => "the contribution registry is unavailable",
            Self::StaleGeneration => "the contribution generation is stale",
        };
        formatter.write_str(message)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::plugin_contracts::{CallbackId, ContributionOwner, PLUGIN_API_VERSION};
    use std::collections::BTreeSet;

    fn plugin(value: &str) -> PluginId {
        PluginId::parse(value).unwrap()
    }

    fn grant(plugin_id: PluginId, capabilities: &[Capability]) -> CapabilityGrant {
        CapabilityGrant {
            api_version: PLUGIN_API_VERSION,
            plugin_id,
            capabilities: capabilities.iter().copied().collect::<BTreeSet<_>>(),
        }
    }

    fn registration(
        plugin_id: PluginId,
        generation: u64,
        contribution_id: &str,
        kind: ContributionKind,
    ) -> ContributionRegistration {
        ContributionRegistration {
            api_version: PLUGIN_API_VERSION,
            owner: ContributionOwner {
                plugin_id,
                generation,
            },
            contribution_id: ContributionId::parse(contribution_id).unwrap(),
            kind,
            descriptor: ContributionDescriptor {
                label: "Personal command".to_string(),
                category: Some("Personal".to_string()),
                icon: Some("tools".to_string()),
            },
            command_id: (kind == ContributionKind::Toolbar)
                .then(|| ContributionId::parse("personal.command").unwrap()),
            callback_id: CallbackId::parse(format!("callback.{contribution_id}")).unwrap(),
            visible_callback_id: None,
            enabled_callback_id: None,
        }
    }

    #[test]
    fn registers_only_contributions_covered_by_the_grant() {
        let plugin_id = plugin("personal.init");
        let mut broker = ContributionBroker::default();
        let result = broker.register_generation(
            &grant(plugin_id.clone(), &[Capability::CommandsRegister]),
            vec![registration(
                plugin_id,
                1,
                "personal.command",
                ContributionKind::Toolbar,
            )],
        );

        assert_eq!(
            result,
            Err(ContributionBrokerError::CapabilityDenied(
                Capability::ToolbarRegister
            ))
        );
        assert!(broker
            .registrations_for(&plugin("personal.init"))
            .is_empty());
    }

    #[test]
    fn replaces_an_owners_previous_generation_atomically() {
        let plugin_id = plugin("personal.init");
        let command_grant = grant(plugin_id.clone(), &[Capability::CommandsRegister]);
        let mut broker = ContributionBroker::default();
        broker
            .register_generation(
                &command_grant,
                vec![registration(
                    plugin_id.clone(),
                    1,
                    "personal.old",
                    ContributionKind::Command,
                )],
            )
            .unwrap();
        broker
            .register_generation(
                &command_grant,
                vec![registration(
                    plugin_id.clone(),
                    2,
                    "personal.new",
                    ContributionKind::Command,
                )],
            )
            .unwrap();

        assert!(broker
            .get(&ContributionId::parse("personal.old").unwrap())
            .is_none());
        assert_eq!(broker.registrations_for(&plugin_id).len(), 1);
        assert_eq!(broker.registrations_for(&plugin_id)[0].owner.generation, 2);
    }

    #[test]
    fn rejects_cross_plugin_contribution_id_collisions() {
        let first = plugin("first.plugin");
        let second = plugin("second.plugin");
        let mut broker = ContributionBroker::default();
        broker
            .register_generation(
                &grant(first.clone(), &[Capability::CommandsRegister]),
                vec![registration(
                    first,
                    1,
                    "shared.command",
                    ContributionKind::Command,
                )],
            )
            .unwrap();

        let result = broker.register_generation(
            &grant(second.clone(), &[Capability::CommandsRegister]),
            vec![registration(
                second,
                1,
                "shared.command",
                ContributionKind::Command,
            )],
        );

        assert_eq!(
            result,
            Err(ContributionBrokerError::ContributionIdCollision)
        );
    }

    #[test]
    fn revocation_removes_every_registration_for_a_plugin() {
        let plugin_id = plugin("personal.init");
        let mut broker = ContributionBroker::default();
        broker
            .register_generation(
                &grant(
                    plugin_id.clone(),
                    &[Capability::CommandsRegister, Capability::ToolbarRegister],
                ),
                vec![
                    registration(
                        plugin_id.clone(),
                        1,
                        "personal.command",
                        ContributionKind::Command,
                    ),
                    registration(
                        plugin_id.clone(),
                        1,
                        "personal.toolbar",
                        ContributionKind::Toolbar,
                    ),
                ],
            )
            .unwrap();

        broker.revoke_plugin(&plugin_id);

        assert!(broker.registrations_for(&plugin_id).is_empty());
    }

    #[test]
    fn rejects_toolbar_without_a_command_from_its_generation() {
        let plugin_id = plugin("personal.init");
        let mut broker = ContributionBroker::default();
        let result = broker.register_generation(
            &grant(plugin_id.clone(), &[Capability::ToolbarRegister]),
            vec![registration(
                plugin_id,
                1,
                "personal.toolbar",
                ContributionKind::Toolbar,
            )],
        );

        assert_eq!(result, Err(ContributionBrokerError::MissingToolbarCommand));
    }

    #[test]
    fn rejects_duplicate_and_stale_generations_without_replacing_live_state() {
        let plugin_id = plugin("personal.init");
        let command_grant = grant(plugin_id.clone(), &[Capability::CommandsRegister]);
        let mut broker = ContributionBroker::default();
        broker
            .register_generation(
                &command_grant,
                vec![registration(
                    plugin_id.clone(),
                    2,
                    "personal.live",
                    ContributionKind::Command,
                )],
            )
            .unwrap();

        let stale = broker.register_generation(
            &command_grant,
            vec![registration(
                plugin_id.clone(),
                1,
                "personal.stale",
                ContributionKind::Command,
            )],
        );
        assert_eq!(stale, Err(ContributionBrokerError::StaleGeneration));

        let duplicate = broker.register_generation(
            &command_grant,
            vec![
                registration(
                    plugin_id.clone(),
                    3,
                    "personal.duplicate",
                    ContributionKind::Command,
                ),
                registration(
                    plugin_id.clone(),
                    3,
                    "personal.duplicate",
                    ContributionKind::Command,
                ),
            ],
        );
        assert_eq!(
            duplicate,
            Err(ContributionBrokerError::DuplicateContributionId)
        );
        assert!(broker
            .get(&ContributionId::parse("personal.live").unwrap())
            .is_some());
    }

    #[test]
    fn lists_only_command_descriptors_for_frontend_consumers() {
        let plugin_id = plugin("personal.init");
        let mut broker = ContributionBroker::default();
        broker
            .register_generation(
                &grant(
                    plugin_id.clone(),
                    &[Capability::CommandsRegister, Capability::ToolbarRegister],
                ),
                vec![
                    registration(
                        plugin_id.clone(),
                        1,
                        "personal.command",
                        ContributionKind::Command,
                    ),
                    registration(plugin_id, 1, "personal.toolbar", ContributionKind::Toolbar),
                ],
            )
            .unwrap();

        let descriptors = broker.command_descriptors();

        assert_eq!(descriptors.len(), 1);
        assert_eq!(descriptors[0].0.as_str(), "personal.command");
        assert_eq!(descriptors[0].1.label, "Personal command");
    }
}
