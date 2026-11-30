---
title: "The Human Brain Is Actually a Hundred-Trillion-Parameter, Analog-Digital Hybrid, 1-Bit Spike-Activated, 99.9%-Sparse, Full-Duplex Streaming-Inference, Real-Time Plastic-Weight Multimodal MoE Model"
description: "Strip away the romantic narrative of evolution and look only at information processing and energy constraints, and the mammalian brain turns out to be closely isomorphic to a sparse Mixture-of-Experts model. LLMs are not inventing a paradigm of intelligence; they are converging on a solution natural selection validated long ago."
pubDate: 2026-04-19
tags: [AI, Neuroscience]
cover: ../../../assets/posts/brain-moe/cover.jpg
---

The vagueness of the word "intelligence" tends to obscure its underlying computational substance. Strip biological evolution of its romantic narrative and examine it purely through the lens of information processing and energy constraints, and the architecture of the mammalian brain turns out to be closely isomorphic to the modern sparse Mixture-of-Experts model (MoE). Today's LLMs are not "inventing" a paradigm of intelligence; they are using energy-hungry digital brute force to approximate an optimum that natural selection validated long ago.

## 01 Parameter Budget and the Sparsity Regime

The parameter mapping hinges on the synapse. The human neocortex contains roughly $$8.6 \times 10^{10}$$ neurons$$^1$$, and each neuron forms on average $$10^3 \sim 10^4$$ synaptic connections. The total parameter count is $$N_{\text{total}} \approx 10^{14} \sim 5 \times 10^{14}$$ ($$100\text{T} \sim 500\text{T}$$).

Yet the brain never relies on a dense forward pass for inference. The mean firing rate of cortical neurons is only $$0.1 \sim 10 \text{Hz}$$, and it follows a long-tailed distribution$$^2$$. Define the instantaneous fraction of active synapses as $$\alpha$$; the active parameter count is then $$N_{\text{active}} = \alpha N_{\text{total}}$$. Sparse coding theory and cortical microelectrode recordings place $$\alpha$$ in the $$0.1\% \sim 1\%$$ range for specific cognitive tasks$$^3$$. This means:  

$$
N_{\text{active}} \approx 5 \times 10^{11} \quad (\text{i.e. } 500\text{B})
$$

The sparsity is $$\gamma = N_{\text{active}} / N_{\text{total}} \approx 10^{-3}$$. Modern MoE models typically use $$\text{Top-}k$$ routing ($$k \in \{1, 2\}$$), with sparsity mostly on the order of $$10^{-2} \sim 10^{-1}$$. The brain's $$\gamma \approx 10^{-3}$$ lets it sustain extraordinary energy efficiency on a $$20\text{W}$$ budget ($$\sim 10^{15} \text{ops/Joule}$$), far beyond the $$\sim 10^{10} \text{ops/Joule}$$ of current silicon<sup>4</sup>.

## 02 Analog Weights and the Physical Realization of 1-Bit Activations

The quantization roadmap in AI tries to approach biological efficiency in the digital domain, but it ignores a fundamental difference in physical implementation. The brain uses a hybrid architecture: **analog storage $$\rightarrow$$ digital transmission**.

**Weights (Analog Storage):** Synaptic strength $$w_{ij}$$ is determined continuously by vesicle release probability $$p$$, receptor density $$\rho$$ and the geometry of the synaptic cleft, with no discrete bit-width limit. Its updates follow Spike-Timing-Dependent Plasticity (STDP)$$^5$$, and the weight change is the result of a continuous-time integral:  

$$
\Delta w_{ij} \propto \int_{-\infty}^{\infty} W(\Delta t) \cdot s_i(t) s_j(t+\Delta t) \, d\Delta t
$$

This gives the weights near-infinite precision and fundamentally avoids the truncation error that digital quantization introduces.

**Activations (1-Bit Activation):** The action potential obeys the "all-or-none" law of the Hodgkin-Huxley model$$^6$$. A neuron's output $$s(t)$$ is a discrete spike train:  

$$
s(t) = \sum_{k} \delta(t - t_k)
$$

where $$t_k$$ are the moments at which the membrane potential $$V_m$$ crosses the threshold $$\theta$$. The transmission channel is quantized to the extreme of 1 bit, yet through population coding and dendritic integration the system reconstructs a high-precision representation at the accumulation stage $$\sum_j w_{ij} s_j(t)$$. The architecture keeps storage density in the analog regime and resists transmission noise in the digital one.

## 03 Global Routing and the Shared Substrate

The Transformer design in which the Attention layer serves as a shared substrate and the FFNs serve as MoE experts has precise anatomical and functional counterparts in the brain.

**Shared layers $$\leftrightarrow$$ Global Workspace:** Baars's Global Workspace Theory (GWT) holds that consciousness is not diffused globally but is a limited broadcast from specialized modules onto a "public blackboard"$$^7$$. Neuroimaging experiments by Dehaene and colleagues confirm that this corresponds to high-frequency gamma synchronization across the prefrontal-parietal network (Global Ignition)$$^8$$. Mathematically, it is isomorphic to the weighted projection of Self-Attention:  

$$
\mathbf{y} = \text{Softmax}\left(\frac{\mathbf{Q}\mathbf{K}^\top}{\sqrt{d_k}}\right)\mathbf{V} \longrightarrow \text{GWT Broadcast}
$$

Attention does not store facts. It computes relational weights, defines the current context, and acts as a shared pre-filter for every downstream expert.

**Expert routing $$\leftrightarrow$$ Thalamocortical Gating:** The thalamus is not a simple relay station but a state-dependent, nonlinear gating network. The thalamic reticular nucleus (TRN) performs lateral inhibition, implementing the "winner-take-all" logic of $$\text{Top-}k$$ routing. The prefrontal cortex (PFC) supplies a top-down task bias $$b_{\text{task}}$$ that dynamically reshapes the distribution of the gating function $$G(\mathbf{x})$$:  

$$
G(\mathbf{x})_i = \text{HardTopK}\left( \sigma(\mathbf{W}_g \mathbf{x} + \mathbf{b}_{\text{task}}) \right)
$$

This hierarchical routing strictly decouples general context processing (shared) from specialized computation (sparse), avoiding the "expert collapse" problem common in early MoE architectures.

## 04 Full-Duplex Streaming and Predictive Coding

Current LLMs are half-duplex batch-processing systems. The brain is a **full-duplex continuous stream**.

The sensory input stream and the motor/language output stream run fully in parallel, and internally the system runs a <strong>predictive coding</strong> framework$$^9$$. The brain does not passively respond to stimuli; it continuously generates top-down prior predictions $$\hat{\mathbf{s}}(t)$$ and computes the prediction error $$\boldsymbol{\epsilon}(t)$$ against the bottom-up sensory input $$\mathbf{s}(t)$$:  

$$
\boldsymbol{\epsilon}(t) = \mathbf{s}(t) - f(\hat{\mathbf{s}}(t); \mathbf{W})
$$

Local weight updates aim to minimize this prediction error (or the free-energy bound). This means the brain's TTFT is extremely low, and mid-output it can preempt itself in real time based on error signals from the incoming stream. There is no waiting for an EOS token: inference and perception are coupled in a closed loop on millisecond cycles.

## 05 Training/Inference Phase Collapse and Short-Term Plasticity

AI draws a strict line between training and inference. The brain has no such boundary.

<strong>Short-Term Synaptic Plasticity (STP)</strong> lets synaptic weights drift dynamically on timescales of milliseconds to seconds during inference$$^{10}$$. The synaptic utilization $$u$$ and the available transmitter resources $$R$$ evolve with the spike train:  

$$
\begin{aligned} u_{n+1} &= u_n + U(1-u_n)e^{-\Delta t/\tau_f} \\ R_{n+1} &= R_n(1-u_{n+1})e^{-\Delta t/\tau_d} \end{aligned}
$$

This mechanism lets the brain temporarily "write" contextual features within a single forward pass, equivalent to overlaying a transient patch $$\Delta \mathbf{W}_{\text{context}}(t)$$ on the weight matrix. Here the mapping between the context window and working memory gets an explanation at the level of dynamics.

## 06 The Fragility of Probabilistic Representations and External Verification (Tool Use)

Whether it is a human's mental-arithmetic slip or an LLM's hallucination, the root cause is **the intrinsic conflict between distributed weight storage and deterministic logical retrieval**.

Facts and logic are not stored in a database with well-defined addresses; they are probabilistic attractors on a high-dimensional manifold. Recall or computation is the evolution of a trajectory across that manifold. When the path drifts out of the basin of attraction, the system falls into a local minimum.

Higher intelligence shows not in parameter scale but in **metacognitive routing**: the system recognizes that the current input touches a low-confidence region of its weights $$\rightarrow$$ triggers a gating switch $$\rightarrow$$ calls an external deterministic tool. Tool use is, at bottom, the explicit offloading of a probabilistic system onto a deterministic computation graph.

## Conclusion

Technological progress shows a kind of spiral atavism. Humans built dense networks out of high-precision transistors, hit the memory wall and the power wall, and were forced toward sparse MoE, low-precision quantization and streaming inference. Every engineering compromise moves closer to that primordial architecture running on $$20\text{W}$$, with 1-bit spikes and continuously plastic weights.

The bottleneck of intelligence may never have been compute density, but how to weave the most efficient dynamic routing out of the crudest physical components. We are not inventing a new architecture; we are merely recompiling, in the language of mathematics, low-level code written billions of years ago.

---

### References

1.  Azevedo, F. A. C., et al. (2009). Equal numbers of neuronal and nonneuronal cells make the human brain an isometrically scaled-up primate brain. *Journal of Comparative Neurology*, 513(5), 532–541.
2.  Buzsáki, G., & Mizuseki, K. (2014). The log-dynamic brain: how skewed distributions affect network operations. *Nature Reviews Neuroscience*, 15(4), 264–278.
3.  Olshausen, B. A., & Field, D. J. (1996). Emergence of simple-cell receptive field properties by learning a sparse code for natural images. *Nature*, 381(6583), 607–609.
4.  Horowitz, M. (2014). Computing’s energy problem (and what we can do about it). *IEEE ISSCC*, 10–14.
5.  Bi, G. Q., & Poo, M. M. (1998). Synaptic modifications in cultured hippocampal neurons. *Journal of Neuroscience*, 18(24), 10464–10472.
6.  Hodgkin, A. L., & Huxley, A. F. (1952). A quantitative description of membrane current. *The Journal of Physiology*, 117(4), 500–544.
7.  Baars, B. J. (1988). *A Cognitive Theory of Consciousness*. Cambridge University Press.
8.  Dehaene, S., & Changeux, J. P. (2011). Experimental and theoretical approaches to conscious processing. *Neuron*, 70(2), 200–227.
9.  Friston, K. (2010). The free-energy principle: a unified brain theory? *Nature Reviews Neuroscience*, 11(2), 127–138.
10. Tsodyks, M., & Markram, H. (1997). The neural code depends on neurotransmitter release probability. *PNAS*, 94(2), 719–723.
