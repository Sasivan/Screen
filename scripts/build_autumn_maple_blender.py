import bpy
import math
import random
import os
from array import array
from mathutils import Vector


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GLB_OUT = os.path.join(ROOT, 'public', 'models', 'autumn-maple-tree.glb')
BLEND_OUT = os.path.join(ROOT, 'autumn-maple-blender.blend')
PREVIEW_OUT = os.path.join(ROOT, 'autumn-maple-blender-preview.png')
OPEN_TREE_MODEL = os.path.join(ROOT, 'public', 'models', 'tree-small-02', 'tree_small_02_autumn.gltf')
random.seed(173801)


def srgb_channel_to_linear(value):
    value /= 255.0
    return value / 12.92 if value < 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def hex_color(value):
    value = value.lstrip('#')
    return tuple(srgb_channel_to_linear(int(value[i:i + 2], 16)) for i in (0, 2, 4))


def material(name, color, roughness=0.8, emission=0.0, color_texture=None):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*hex_color(color), 1.0)
    mat.use_nodes = True
    principled = mat.node_tree.nodes.get('Principled BSDF')
    principled.inputs['Base Color'].default_value = (*hex_color(color), 1.0)
    principled.inputs['Roughness'].default_value = roughness
    if color_texture is not None:
        texture_node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        texture_node.image = color_texture
        texture_node.interpolation = 'Linear'
        mat.diffuse_color = (1,1,1,1)
        principled.inputs['Base Color'].default_value = (1,1,1,1)
        mat.node_tree.links.new(texture_node.outputs['Color'], principled.inputs['Base Color'])
    if 'Emission Color' in principled.inputs:
        principled.inputs['Emission Color'].default_value = (*hex_color(color), 1.0)
        principled.inputs['Emission Strength'].default_value = emission
    mat.use_backface_culling = False
    return mat


def bark_material():
    mat = material('Bark | warm ridged maple', '#68452E', 0.92, 0.1)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    principled = nodes.get('Principled BSDF')
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 5.5
    noise.inputs['Detail'].default_value = 4.0
    noise.inputs['Roughness'].default_value = 0.72
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.24
    ramp.color_ramp.elements[0].color = (*hex_color('#3C261C'), 1)
    ramp.color_ramp.elements[1].position = 0.77
    ramp.color_ramp.elements[1].color = (*hex_color('#805238'), 1)
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.18
    bump.inputs['Distance'].default_value = 0.055
    links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    # A constant base color exports correctly to glTF; Noise still drives the bark bump.
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], principled.inputs['Normal'])
    return mat


def create_leaf_pattern(base_hex):
    size = 128
    image = bpy.data.images.new(f'Procedural maple grain {base_hex}', width=size, height=size, alpha=True)
    pixels = array('f')
    base=hex_color(base_hex)
    veins = [((0,-.5),(0,.52)),((0,-.12),(-.30,.12)),((0,-.12),(.30,.12)),
             ((0,.08),(-.25,.32)),((0,.08),(.25,.32)),((0,.28),(-.12,.48)),((0,.28),(.12,.48))]
    for y in range(size):
        local_y = (y / (size-1)-.5)*1.2
        for x in range(size):
            local_x = x / (size-1)-.5
            distance = 10.0
            for (ax,ay),(bx,by) in veins:
                dx,dy=bx-ax,by-ay
                t=max(0.0,min(1.0,((local_x-ax)*dx+(local_y-ay)*dy)/(dx*dx+dy*dy)))
                distance=min(distance,math.hypot(local_x-(ax+t*dx),local_y-(ay+t*dy)))
            grain=.035*math.sin(x*.48+y*.21)+.025*math.sin(y*.73-x*.19)+random.uniform(-.035,.035)
            brightness=(.42 if distance<.012 else .88)+grain
            pixels.extend((base[0]*brightness,base[1]*brightness,base[2]*brightness,1.0))
    image.pixels.foreach_set(pixels)
    image.pack()
    return image


def terrain_z(x, y):
    ridge = 0.78 * math.exp(-((y + 0.2) ** 2) / 90.0)
    roll = 0.22 * math.sin(x * 0.19 + 0.2) * math.cos(y * 0.15)
    roll += 0.11 * math.sin(x * 0.42 - y * 0.24)
    slope = -x * 0.02 if x < 0 else -x * 0.55
    return slope + ridge + roll - 0.78


def create_ground_image():
    size = 512
    image = bpy.data.images.new('Procedural autumn earth pigment', width=size, height=size, alpha=True)
    pixels = array('f')
    for y in range(size):
        for x in range(size):
            broad = 0.5 + 0.25 * math.sin(x * 0.027 + math.sin(y * 0.018))
            fine = 0.5 + 0.22 * math.sin(x * 0.11 + y * 0.067) * math.cos(y * 0.12 - x * 0.021)
            grain = random.random() * 0.16
            n = max(0.0, min(1.0, 0.48 * broad + 0.37 * fine + 0.15 * grain))
            r = 0.62 + 0.30 * n
            g = 0.21 + 0.24 * n
            b = 0.045 + 0.06 * n
            pixels.extend((r, g, b, 1.0))
    image.pixels.foreach_set(pixels)
    image.pack()
    return image


def create_ground_material():
    mat = bpy.data.materials.new('Hillside | baked painterly earth')
    mat.diffuse_color = (*hex_color('#B85A20'), 1.0)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    principled = nodes.get('Principled BSDF')
    image_node = nodes.new('ShaderNodeTexImage')
    image_node.image = create_ground_image()
    image_node.interpolation = 'Linear'
    uv = nodes.new('ShaderNodeTexCoord')
    mapping = nodes.new('ShaderNodeVectorMath')
    mapping.operation = 'SCALE'
    mapping.inputs[3].default_value = 5.0
    links.new(uv.outputs['UV'], mapping.inputs[0])
    links.new(mapping.outputs['Vector'], image_node.inputs['Vector'])
    links.new(image_node.outputs['Color'], principled.inputs['Base Color'])
    principled.inputs['Roughness'].default_value = 0.96
    if 'Emission Color' in principled.inputs:
        principled.inputs['Emission Color'].default_value = (*hex_color('#B85A20'),1)
        principled.inputs['Emission Strength'].default_value = .06
    return mat


def create_terrain():
    size = 64
    depth = 32
    center_y = -14
    steps = 128
    verts, faces = [], []
    for row in range(steps + 1):
        y = center_y - depth / 2 + depth * row / steps
        for col in range(steps + 1):
            x = -size / 2 + size * col / steps
            verts.append((x, y, terrain_z(x, y)))
    for row in range(steps):
        for col in range(steps):
            a = row * (steps + 1) + col
            faces.append((a, a + 1, a + steps + 2, a + steps + 1))
    mesh = bpy.data.meshes.new('Rolling hillside grid')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    uv_layer = mesh.uv_layers.new(name='Painterly Earth UV')
    for poly in mesh.polygons:
        for loop_index in poly.loop_indices:
            vertex = mesh.vertices[mesh.loops[loop_index].vertex_index].co
            uv_layer.data[loop_index].uv = ((vertex.x / size) + 0.5, ((vertex.y - center_y) / depth) + 0.5)
    obj = bpy.data.objects.new('12 | broad rolling hillside', mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(create_ground_material())
    return obj


BRANCHES = [
    ([(-0.25,-0.3,0),(0,0.55,0.05),(0.35,1.45,-0.05),(0.55,2.35,0)], .44,.22),
    ([(.18,1.25,0),(-.45,1.95,.2),(-1.35,2.45,.35),(-2.2,2.85,.2)],.24,.07),
    ([(.32,1.7,-.05),(-.2,2.55,-.25),(-.95,3.25,-.3),(-1.5,3.7,-.15)],.2,.06),
    ([(.45,2,0),(.45,2.95,.15),(.25,3.75,.05),(0,4.2,-.1)],.2,.06),
    ([(.35,1.35,0),(1.15,1.55,.1),(2.05,1.75,.2),(2.85,2,.15)],.21,.06),
    ([(.5,2.05,-.05),(1.25,2.75,-.2),(1.9,3.3,-.15),(2.35,3.6,.05)],.19,.05),
    ([(.25,1.65,-.05),(.1,2.4,-.95),(-.3,3.1,-1.65)],.18,.05),
    ([(.3,1.65,.05),(.4,2.4,.95),(.65,3.05,1.55)],.18,.05),
    ([(-.2,.15,0),(-.65,-.05,.35),(-1.05,-.28,.55)],.2,.05),
    ([(-.1,.15,0),(.45,-.05,.45),(.85,-.28,.7)],.18,.05),
    ([(-.25,.15,0),(-.35,-.05,-.55),(-.5,-.28,-.95)],.18,.05),
    ([(-1.15,2.4,.27),(-1.8,2.72,.28),(-2.18,3.12,.32)],.105,.022),
    ([(-1.52,3.18,-.25),(-1.78,3.62,-.28),(-2.05,3.83,-.3)],.09,.02),
    ([(-.05,2.75,.05),(-.45,3.22,.12),(-.75,3.76,.16)],.11,.022),
    ([(.25,3.3,.08),(.45,3.75,.12),(.35,4.14,.16)],.1,.02),
    ([(1.55,3,-.18),(2.12,3.28,-.12),(2.52,3.67,-.08)],.105,.022),
    ([(1.95,1.72,.18),(2.48,1.7,.22),(2.92,1.92,.26)],.1,.02),
    ([(-.5,2.15,.18),(-.9,2.63,.22),(-1,3,.24)],.09,.02),
    ([(-.15,.3,.15),(-.85,.05,1.05),(-1.5,-.35,1.55)],.22,.055),
    ([(.05,.35,.1),(.85,.1,-1.0),(1.55,-.35,-1.55)],.22,.055),
]


def create_trunk():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=OPEN_TREE_MODEL)
    imported = [obj for obj in bpy.data.objects if obj not in before and obj.type == 'MESH']
    obj = next((item for item in imported if 'tree_small_02' in item.name), imported[0])
    for item in imported:
        if item is not obj:
            bpy.data.objects.remove(item, do_unlink=True)
    obj.name = '01 | Poly Haven gnarled trunk and limbs'
    obj.scale = (1.3, 1.2, 1.25)
    obj.data.materials.clear()
    obj.data.materials.append(bark_material())
    for polygon in obj.data.polygons:
        polygon.material_index = 0

    bark = obj.data.materials[0]
    branch_vertices, branch_faces = [], []
    radial_segments = 10
    for branch_index, (points, start_radius, end_radius) in enumerate(BRANCHES):
        controls = [Vector((x, depth, height)) for x, height, depth in points]
        sampled = []
        steps_per_segment = 9
        for segment in range(len(controls) - 1):
            p0 = controls[max(0, segment - 1)]
            p1 = controls[segment]
            p2 = controls[segment + 1]
            p3 = controls[min(len(controls) - 1, segment + 2)]
            for step in range(steps_per_segment):
                t = step / steps_per_segment
                t2, t3 = t * t, t * t * t
                point = 0.5 * (
                    2 * p1 + (-p0 + p2) * t +
                    (2*p0 - 5*p1 + 4*p2 - p3) * t2 +
                    (-p0 + 3*p1 - 3*p2 + p3) * t3
                )
                sampled.append((point, segment + t, len(controls) - 1))
        sampled.append((controls[-1], len(controls) - 1, len(controls) - 1))

        ring_start = len(branch_vertices)
        for sample_index, (point, progress, total) in enumerate(sampled):
            before = sampled[max(0, sample_index - 1)][0]
            after = sampled[min(len(sampled) - 1, sample_index + 1)][0]
            tangent = (after - before).normalized()
            reference = Vector((0, 1, 0)) if abs(tangent.dot(Vector((0, 1, 0)))) < .92 else Vector((1, 0, 0))
            axis_a = tangent.cross(reference).normalized()
            axis_b = tangent.cross(axis_a).normalized()
            u = progress / total
            taper = (1.0 - u) ** 0.88
            radius = end_radius + (start_radius - end_radius) * taper
            if branch_index == 0:
                radius *= 1.0 + 0.22 * math.sin(u * math.pi)
            for side in range(radial_segments):
                angle = math.tau * side / radial_segments
                ridge = 1.0 + 0.055 * math.sin(angle * 5.0 + branch_index)
                vertex = point + radius * ridge * (axis_a * math.cos(angle) + axis_b * math.sin(angle))
                branch_vertices.append(tuple(vertex))

        ring_count = len(sampled)
        for ring in range(ring_count - 1):
            a0 = ring_start + ring * radial_segments
            a1 = a0 + radial_segments
            for side in range(radial_segments):
                nxt = (side + 1) % radial_segments
                branch_faces.append((a0 + side, a0 + nxt, a1 + nxt, a1 + side))

    branch_mesh = bpy.data.meshes.new('Tapered curved maple limb tubes')
    branch_mesh.from_pydata(branch_vertices, [], branch_faces)
    branch_mesh.materials.append(bark)
    branch_mesh.update()
    for polygon in branch_mesh.polygons:
        polygon.use_smooth = True
    branches = bpy.data.objects.new('01b | curved sweeping maple limbs and roots', branch_mesh)
    bpy.context.collection.objects.link(branches)
    return [obj, branches]


MAPLE_OUTLINE = [
    (0,-.52),(-.12,-.35),(-.31,-.42),(-.23,-.16),(-.50,-.07),
    (-.28,.03),(-.34,.34),(-.12,.25),(0,.60),(.12,.25),
    (.34,.34),(.28,.03),(.50,-.07),(.23,-.16),(.31,-.42),(.12,-.35),
]


def create_leaf_cloud(name, clusters, palette, leaf_count):
    leaf_textures=[create_leaf_pattern(color) for color in palette]
    leaf_mats = [material(f'{name} | tone {i+1}', color, 0.82, 0.22, leaf_textures[i]) for i, color in enumerate(palette)]
    vein_mat = material(f'{name} | subtle veins', '#8D4C26', 0.9, 0.035)
    mats = leaf_mats + [vein_mat]
    verts, faces, face_materials, uvs = [], [], [], []
    for cluster_index, (cx, cy, cz, radius, amount, flatten) in enumerate(clusters):
        for _ in range(int(amount * 1.58)):
            theta = random.random() * math.tau
            cos_phi = random.random() * 2 - 1
            sin_phi = math.sqrt(max(0.0, 1.0 - cos_phi * cos_phi))
            edge_wobble = 1.0 + 0.15 * math.sin(theta * 3.0 + cluster_index * 1.71) + 0.08 * math.cos(theta * 5.0 - cluster_index * 0.93)
            r = radius * (0.34 + 0.66 * random.random() ** (1 / 3)) * edge_wobble
            width = 1.2 + 0.08 * math.sin(cluster_index * 2.4)
            depth = 1.05
            height = flatten * 1.35 * (0.9 + 0.1 * math.cos(theta * 2.0 + cluster_index))
            px = cx + r * sin_phi * math.cos(theta) * width
            py = -cz - r * sin_phi * math.sin(theta) * depth
            pz = cy + r * cos_phi * height
            normal = Vector((sin_phi * math.cos(theta) / width, -sin_phi * math.sin(theta) / depth, cos_phi / height)).normalized()
            normal = normal.lerp(Vector((0, -1, 0)), 0.36).normalized()
            world_up = Vector((0, 0, 1))
            tangent_y = world_up - normal * world_up.dot(normal)
            if tangent_y.length < 0.1:
                tangent_y = Vector((1, 0, 0)) - normal * normal.x
            tangent_y.normalize()
            tangent_x = tangent_y.cross(normal).normalized()
            roll = random.random() * math.tau
            axis_x = tangent_x * math.cos(roll) + tangent_y * math.sin(roll)
            axis_y = tangent_y * math.cos(roll) - tangent_x * math.sin(roll)
            scale = random.uniform(0.23, 0.36)
            center_index = len(verts)
            verts.append((px, py, pz + scale * 0.035))
            uvs.append((.5,.5))
            for x, y in MAPLE_OUTLINE:
                cup = 0.035 * (1.0 - min(1.0, x * x + y * y))
                pos = Vector((px, py, pz)) + axis_x * (x * scale) + axis_y * (y * scale) + normal * (cup * scale)
                verts.append(tuple(pos))
                uvs.append((x+.5,y/1.2+.5))
            if len(leaf_mats) >= 9:
                color_flow = 0.45 * math.sin(pz * 1.35 + py * 0.8) + 0.23 * math.sin(pz * 2.8 - py * 0.55)
                gold_edge = -1.95 + color_flow
                red_edge = 1.4 + color_flow * 1.3 + 0.18 * math.cos(py * 1.4)
                if px < gold_edge:
                    tone = 6 + random.randrange(3)
                elif px < red_edge:
                    tone = 3 + random.randrange(3)
                else:
                    tone = random.randrange(3)
            else:
                tone = random.randrange(len(leaf_mats))
            for i in range(len(MAPLE_OUTLINE)):
                faces.append((center_index, center_index + 1 + i, center_index + 1 + ((i + 1) % len(MAPLE_OUTLINE))))
                face_materials.append(tone)
            # Short, tapered central vein; leaf and vein remain in the same combined mesh.
            v0 = len(verts)
            vein_width = scale * 0.010
            start = Vector((px, py, pz)) + axis_y * (-scale * .38) + normal * (scale * .055)
            end = Vector((px, py, pz)) + axis_y * (scale * .39) + normal * (scale * .055)
            verts.extend((tuple(start-axis_x*vein_width), tuple(start+axis_x*vein_width), tuple(end+axis_x*vein_width*.45), tuple(end-axis_x*vein_width*.45)))
            uvs.extend(((.49,.1),(.51,.1),(.505,.84),(.495,.84)))
            faces.extend(((v0,v0+1,v0+2),(v0,v0+2,v0+3)))
            face_materials.extend((len(leaf_mats), len(leaf_mats)))

    mesh = bpy.data.meshes.new(f'{name} | fused leaf cards')
    mesh.from_pydata(verts, [], faces)
    mesh.materials.clear()
    for mat in mats:
        mesh.materials.append(mat)
    uv_layer = mesh.uv_layers.new(name='Random maple leaf vein grain')
    for loop in mesh.loops:
        uv_layer.data[loop.index].uv = uvs[loop.vertex_index]
    for poly, mat_index in zip(mesh.polygons, face_materials):
        poly.material_index = mat_index
        poly.use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def create_foliage():
    deep = [
        (-0.1,3.18,0.2,1.42,1120,.70),(1.25,3.38,-.2,1.48,1260,.66),
        (2.62,3.34,.25,1.42,1160,.66),(3.55,3.23,-.2,1.22,960,.70),
        (1.55,3.24,-2.15,1.28,920,.68),(1.7,3.3,2.15,1.30,920,.68),
        (3.0,3.35,1.8,1.12,760,.68),(3.0,3.35,-1.8,1.12,760,.68),
        (0.25,3.0,1.25,1.65,1900,.88),(1.85,3.0,.75,1.45,1650,.9),
        (-1.35,3.18,.85,1.28,1450,.9),
    ]
    orange = [
        (-1.7,4.02,1.3,1.42,1140,.68),(-.25,4.48,1.5,1.48,1220,.64),
        (1.05,4.22,1.2,1.36,1080,.66),(-1.22,4.02,-.55,1.20,880,.68),
        (-.78,4.08,3.0,1.24,880,.66),(1.02,4.06,-.65,1.14,820,.66),
        (1.14,4.08,3.2,1.16,820,.66),
    ]
    gold = [
        (-3.75,3.54,.15,1.28,1050,.66),(-3.28,4.52,-.1,1.42,1160,.64),
        (-2.02,4.68,.1,1.30,1000,.62),(-3.92,3.52,-1.8,1.12,800,.68),
        (-3.62,3.60,1.8,1.12,800,.66),(-2.55,4.08,-2.2,1.08,760,.66),
        (-2.48,4.16,2.2,1.10,760,.64),
    ]
    # One continuous mesh and one overlapping envelope; color bands follow the crown width.
    clusters = deep + orange + gold
    palette = [
        '#B9291C', '#D02D1E', '#E1361E',
        '#F76518', '#FF7620', '#E94317',
        '#FFB222', '#FFD15C', '#F7931E',
    ]
    return [create_leaf_cloud('02 | continuous red-orange-gold maple canopy', clusters, palette, sum(c[4] for c in clusters))]


def create_rock(name, location, scale):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(material(name + ' sandstone', '#D2A87C', 0.94))
    for poly in obj.data.polygons:
        poly.use_smooth = False
    return obj


def create_ground_leaves():
    colors = ['#9E1B14','#E6321F','#F76518','#FFB222']
    mats = [material('Ground leaf | '+color,color,0.9,0.03) for color in colors]
    verts, faces, face_mats = [], [], []
    for i in range(3500):
        choice = random.random()
        if choice < .58:
            cx, cy, rad = 0.0, -2.4, 4.5
        elif choice < .8:
            cx, cy, rad = -3.2, -3.7, 2.0
        else:
            cx, cy, rad = 2.8, -4.1, 2.2
        a = random.random() * math.tau
        r = rad * math.sqrt(random.random())
        x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
        z = terrain_z(x,y) + 0.045 + random.random() * .035
        angle = random.random() * math.tau
        scale = random.uniform(.13,.24)
        start = len(verts)
        verts.append((x,y,z))
        for lx,ly in MAPLE_OUTLINE:
            vx = lx*math.cos(angle)-ly*math.sin(angle)
            vy = lx*math.sin(angle)+ly*math.cos(angle)
            verts.append((x+vx*scale,y+vy*scale,z+0.01))
        for j in range(len(MAPLE_OUTLINE)):
            faces.append((start,start+1+j,start+1+((j+1)%len(MAPLE_OUTLINE))))
            face_mats.append(random.randrange(len(mats)))
    mesh = bpy.data.meshes.new('fallen leaf carpet mesh')
    mesh.from_pydata(verts,[],faces)
    for mat in mats: mesh.materials.append(mat)
    for poly,index in zip(mesh.polygons,face_mats): poly.material_index=index
    mesh.update()
    obj=bpy.data.objects.new('10 | dense slope-aligned fallen maple leaves',mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def create_grass():
    verts, faces = [], []
    for tuft in range(360):
        x = random.uniform(-10,10)
        y = random.uniform(-9,5)
        ground = terrain_z(x,y)
        for blade in range(random.randint(5,8)):
            angle = random.random()*math.tau
            base_x=x+random.uniform(-.15,.15)
            base_y=y+random.uniform(-.15,.15)
            height=random.uniform(.18,.52)
            width=random.uniform(.025,.05)
            lean=random.uniform(-.14,.14)
            dx,dy=math.cos(angle),math.sin(angle)
            side_x,side_y=-dy*width,dx*width
            start=len(verts)
            verts.extend([
                (base_x-side_x,base_y-side_y,ground),
                (base_x+side_x,base_y+side_y,ground),
                (base_x+lean+side_x*.12,base_y+lean*.4+side_y*.12,ground+height*.8),
                (base_x+lean,base_y+lean*.4,ground+height),
            ])
            faces.extend(((start,start+1,start+2),(start,start+2,start+3)))
    mesh=bpy.data.meshes.new('curved amber grass blades')
    mesh.from_pydata(verts,[],faces)
    mat=material('08-09 | amber dry grass','#CD8C32',.85,.04)
    mesh.materials.append(mat)
    obj=bpy.data.objects.new('08-09 | clustered windblown grass tufts',mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def create_clouds():
    white=material('Cloud tops | warm white','#FFFDF5',.9,.12)
    shade=material('Cloud undersides | blue shadow','#A9D3F7',.95,.04)
    cloud_group=bpy.data.collections.new('13 | painterly cumulus and horizon clouds')
    bpy.context.scene.collection.children.link(cloud_group)
    shapes=[(-13, 20, 9, 4.8, 2.8),(-10,20,11,5.6,3.2),(-7,20,9,4.1,2.5),(-4,20,8,3.2,2.0),
            (-16,23,4.7,2.5,2.0),(-9,23,5,2.7,2.2),(-2,23,4.1,2.3,1.8)]
    for i,(x,y,z,sx,sz) in enumerate(shapes):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,radius=1,location=(x,y,z))
        obj=bpy.context.object
        obj.name=f'Cloud puff {i+1:02d}'
        obj.scale=(sx,2.0,sz)
        obj.data.materials.append(shade if i<4 else white)
        for poly in obj.data.polygons: poly.use_smooth=True
        for collection in list(obj.users_collection): collection.objects.unlink(obj)
        cloud_group.objects.link(obj)


def setup_scene(tree_objects):
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=20
    scene.render.resolution_x=960
    scene.render.resolution_y=1024
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.film_transparent=False
    scene.view_settings.view_transform='AgX'
    scene.world.color=(0.015,0.12,0.32)

    world=scene.world
    world.use_nodes=True
    bg=world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value=(*hex_color('#1688EF'),1)
    bg.inputs['Strength'].default_value=.8

    bpy.ops.object.light_add(type='AREA',location=(-8,-5,14))
    key=bpy.context.object
    key.name='Warm upper-left sun'
    key.data.energy=2350
    key.data.shape='DISK'
    key.data.size=8
    key.rotation_euler=(Vector((0,0,2))-key.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.light_add(type='AREA',location=(4,7,10))
    fill=bpy.context.object
    fill.name='Cool sky bounce'
    fill.data.energy=1400
    fill.data.color=(.58,.76,1.0)
    fill.data.size=11
    fill.rotation_euler=(Vector((0,0,3))-fill.location).to_track_quat('-Z','Y').to_euler()

    bpy.ops.object.camera_add(location=(0,-15.5,7.2))
    camera=bpy.context.object
    camera.name='Low-angle reference camera'
    camera.data.lens=42
    target=Vector((0,-0.1,3.6))
    camera.rotation_euler=(target- camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera=camera

    # Wider, lower crown proportions match the close-up reference while leaving the trunk rooted.
    for foliage in tree_objects:
        if foliage.name.startswith('02 |'):
            foliage.scale=(1.55,1.25,2.45)
            foliage.location.z=-3.6
        elif foliage.name.startswith('04 |'):
            foliage.scale=(1.18,1.20,1.872)
            foliage.location.z=-1.3

    # Select only the tree meshes for the web-friendly GLB export.
    bpy.ops.object.select_all(action='DESELECT')
    for obj in tree_objects:
        obj.select_set(True)
        for child in obj.children_recursive:
            child.select_set(True)
    bpy.context.view_layer.objects.active=tree_objects[0]
    bpy.ops.export_scene.gltf(filepath=GLB_OUT,export_format='GLB',use_selection=True,export_apply=True,export_yup=True)
    bpy.ops.object.select_all(action='DESELECT')
    scene.render.filepath=PREVIEW_OUT
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    bpy.ops.render.render(write_still=True)


def main():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for datablocks in (bpy.data.meshes,bpy.data.curves,bpy.data.materials,bpy.data.cameras,bpy.data.lights):
        for block in list(datablocks):
            if block.users==0:
                datablocks.remove(block)
    create_terrain()
    tree_objects=create_trunk()
    tree_objects.extend(create_foliage())
    create_ground_leaves()
    create_grass()
    for name,loc,scale in [
        ('06 | main sandstone boulder',(-3.7,-3.0,terrain_z(-3.7,-3.0)+.35),(.75,.62,.48)),
        ('06 | small left shoulder rock',(-4.7,-3.4,terrain_z(-4.7,-3.4)+.19),(.38,.34,.27)),
        ('06 | small right rock',(4.1,-4.2,terrain_z(4.1,-4.2)+.23),(.46,.38,.3)),
        ('06 | foreground flat stone',(2.8,-7.2,terrain_z(2.8,-7.2)+.22),(.5,.42,.26)),
    ]:
        create_rock(name,loc,scale)
    create_clouds()
    setup_scene(tree_objects)


main()
