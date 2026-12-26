extends Node3D
const SANS=preload("res://fonts/DMSans_400Regular.ttf")
const BOLD=preload("res://fonts/DMSans_700Bold.ttf")
const SERIF=preload("res://fonts/Lora_400Regular.ttf")
const MILK="fff2d4"
const BRASS="ffce86"
const NAVY="10212af5"
func at(control,parent,x,y,w,h,ax=0.,ay=0.,block=false):
 parent.add_child(control)
 control.anchor_left=ax
 control.anchor_right=ax
 control.anchor_top=ay
 control.anchor_bottom=ay
 control.offset_left=x
 control.offset_top=y
 control.offset_right=x+w
 control.offset_bottom=y+h
 control.mouse_filter=Control.MOUSE_FILTER_STOP if block else Control.MOUSE_FILTER_IGNORE
 return control
func style(c,edge,r=10):
 var s=StyleBoxFlat.new()
 s.bg_color=Color(c)
 s.border_color=Color(edge)
 s.set_border_width_all(1)
 s.set_corner_radius_all(r)
 return s
func plate(parent,x,y,w,h,ax=0.,ay=0.,bg=NAVY,edge="f4dfa340",r=11):
 var p=at(Panel.new(),parent,x,y,w,h,ax,ay)
 p.add_theme_stylebox_override("panel",style(bg,edge,r))
 return p
func txt(parent,value,x,y,w,h,size=16,col=MILK,font=SANS,align=1,ax=0.,ay=0.):
 var l=at(Label.new(),parent,x,y,w,h,ax,ay)
 l.add_theme_font_override("font",font)
 l.add_theme_font_size_override("font_size",size)
 l.add_theme_color_override("font_color",Color(col))
 l.text=value
 l.horizontal_alignment=align
 l.vertical_alignment=1
 return l
func button(parent,value,x,y,w,h,fn,ax=0.,ay=0.,featured=false):
 var b=at(Button.new(),parent,x,y,w,h,ax,ay,true)
 b.text=value
 b.mouse_default_cursor_shape=Control.CURSOR_POINTING_HAND
 b.focus_mode=Control.FOCUS_NONE
 b.add_theme_font_override("font",BOLD)
 b.add_theme_font_size_override("font_size",16)
 b.add_theme_stylebox_override("normal",style("ffd188" if featured else NAVY,"ffdfaa90" if featured else "f5d8a35e"))
 b.add_theme_stylebox_override("hover",style("ffe2a9" if featured else "244452","ffd387"))
 b.add_theme_stylebox_override("pressed",style("e0a353" if featured else "366067","ffdea7"))
 for state in ["font_color","font_hover_color","font_pressed_color"]:
  b.add_theme_color_override(state,Color("172731" if featured else MILK))
 b.pressed.connect(fn)
 return b
